-- 방문자 계정의 DB 단계: 닉네임(profiles)과 저장한 장소·행사(saved_places, saved_events)를 추가한다(2026-12-01 사용자 결정).
-- 지금까지 로그인하는 사람은 관리자뿐이었다. 앞으로 카카오·구글로 가입한 방문자도 authenticated 역할이 되므로,
-- 세 테이블 모두 "로그인했다"가 아니라 "내 행이다"를 조건으로 건다. anon에는 아무 권한도 주지 않는다.
-- 되돌리기: supabase/rollbacks/20261201074637_add_profiles_and_saved_items.sql
--
-- 운영 적용 전 확인(읽기 전용)
--   1) 같은 이름의 table이 없어야 한다(셋 다 null).
--      select to_regclass('public.profiles'), to_regclass('public.saved_places'), to_regclass('public.saved_events');
--   2) updated_at trigger가 쓰는 함수가 있어야 한다(null이 아니어야 한다).
--      select to_regprocedure('public.set_updated_at()');
--   3) 관리자가 아닌 사용자가 이미 있는지 본다. 0이 아니면 이메일 가입이 열려 있었다는 뜻이라 먼저 확인한다.
--      select count(*) from auth.users as u
--      where not exists (select 1 from public.admin_users as a where a.user_id = u.id);

-- 1. profiles: 사용자와 1:1인 닉네임.
--    행은 가입할 때 trigger로 만들지 않고 닉네임 화면의 server action이 만든다. trigger가 실패하면 가입 자체가 막히는데,
--    닉네임은 중복 검사에서 실패할 수 있는 값이기 때문이다. 그래서 "프로필 행이 없다"가 곧 "닉네임을 아직 안 정했다"이다.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 2~12자, 한글(완성형 가~힣)·영문·숫자. 공백·기호·자음/모음 낱자·이모지·전각 문자는 받지 않는다.
  -- 낱자("ㅋㅋㅋ")를 받지 않는 것은 사용자 결정이다(2026-12-01).
  -- 서버의 zod 검증과 같은 규칙을 여기에도 두는 이유: authenticated는 자기 token으로 Data API를 직접 부를 수 있어,
  -- server action의 검증만으로는 규칙이 지켜지지 않는다.
  constraint profiles_nickname_format check (nickname ~ '^[가-힣a-zA-Z0-9]{2,12}$'),
  -- 운영자를 사칭하는 낱말. 낱말이 들어 있기만 해도, 영문 대소문자가 달라도 막는다.
  -- 낱말을 바꾸려면 이 제약을 지우고 다시 만드는 migration을 쓴다(이미 있는 닉네임이 새 규칙에 걸리는지 먼저 조회).
  constraint profiles_nickname_not_reserved check (lower(nickname) !~ '관리자|운영자|속초모아|admin')
);

-- 영문 대소문자만 다른 닉네임도 같은 닉네임으로 본다. 한글·숫자는 lower()로 바뀌지 않는다.
create unique index profiles_nickname_lower_key on public.profiles (lower(nickname));

create trigger set_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

-- 2. 저장한 장소·행사. 기본키가 (사용자, 대상)이라 같은 것을 두 번 저장할 수 없다.
--    장소와 행사를 한 table에 섞으면 대상 id에 외래키를 걸 수 없어 둘로 나눈다.
--    탈퇴하거나 장소·행사가 지워지면 저장 행도 함께 지워진다(on delete cascade).
create table public.saved_places (
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

create table public.saved_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

-- 기본키 index는 user_id로 시작해 "내 저장 목록"에만 쓰인다. 장소·행사를 지울 때 딸린 저장 행을 찾는 데는
-- 대상 칸의 index가 따로 필요하다(없으면 지울 때마다 table 전체를 읽는다).
create index saved_places_place_id_idx on public.saved_places (place_id);
create index saved_events_event_id_idx on public.saved_events (event_id);

-- 3. RLS: 정책은 작업별로 나누고, grant가 있는 작업에만 만든다(supabase/AGENTS.md).
alter table public.profiles enable row level security;
alter table public.saved_places enable row level security;
alter table public.saved_events enable row level security;

create policy "Users read own profile" on public.profiles
for select to authenticated
using ((select auth.uid()) = id);
create policy "Users create own profile" on public.profiles
for insert to authenticated
with check ((select auth.uid()) = id);
-- using은 "어느 행을 고칠 수 있나", with check는 "고친 뒤의 행이 여전히 내 것인가"다. 둘 다 있어야 한다.
create policy "Users update own profile" on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Users read own saved places" on public.saved_places
for select to authenticated
using ((select auth.uid()) = user_id);
create policy "Users save places for themselves" on public.saved_places
for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy "Users remove own saved places" on public.saved_places
for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "Users read own saved events" on public.saved_events
for select to authenticated
using ((select auth.uid()) = user_id);
create policy "Users save events for themselves" on public.saved_events
for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy "Users remove own saved events" on public.saved_events
for delete to authenticated
using ((select auth.uid()) = user_id);

-- 4. grant: Supabase는 새 table에 anon·authenticated의 모든 권한을 기본으로 준다. 쓰는 것만 남긴다.
--    - profiles: delete를 주지 않는다. 프로필은 탈퇴(사용자 삭제) 때 함께 지워진다.
--    - 저장 table: update를 주지 않는다. 저장은 insert, 해제는 delete다.
--    - 쓰기는 칸 단위로 준다. created_at·updated_at은 DB가 채우는 값이라 사용자가 정하지 못하고,
--      profiles.id는 만든 뒤에 바꾸지 못한다.
--      그래서 profiles에는 upsert(on conflict do update)를 쓸 수 없다. id까지 update하려 해 권한 오류가 난다.
--      닉네임을 처음 정할 때는 insert, 바꿀 때는 update로 나눠 쓴다.
revoke all on table public.profiles, public.saved_places, public.saved_events from anon, authenticated;

grant select on table public.profiles, public.saved_places, public.saved_events to authenticated;
grant insert (id, nickname), update (nickname) on table public.profiles to authenticated;
grant insert (user_id, place_id) on table public.saved_places to authenticated;
grant insert (user_id, event_id) on table public.saved_events to authenticated;
grant delete on table public.saved_places, public.saved_events to authenticated;

comment on table public.profiles is '방문자 닉네임. 사용자와 1:1이고 닉네임 화면의 server action이 만든다(행이 없으면 닉네임을 아직 정하지 않은 사용자).';
comment on table public.saved_places is '방문자가 저장한 장소. 기본키 (user_id, place_id)로 중복 저장을 막는다.';
comment on table public.saved_events is '방문자가 저장한 행사. 기본키 (user_id, event_id)로 중복 저장을 막는다.';
