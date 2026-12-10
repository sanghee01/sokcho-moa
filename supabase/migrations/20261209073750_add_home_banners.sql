-- 홈 위쪽 배너를 "지금 많이 보는 행사"(조회수로 자동 선택)에서 관리자가 올리는 이미지 + 링크로 바꾼다(2026-12-09 사용자 결정).
-- 배너 한 장은 모바일 이미지(2:1, 필수)와 PC 이미지(4:1, 선택)를 가진다. 화면 폭 1024px에서 바꿔 보여 준다.
-- 노출 기간 대신 공지처럼 공개/비공개 스위치로 관리하고, 최근 공개한 배너가 앞에 온다.
-- 이미지 파일은 새 bucket을 만들지 않고 기존 공개 bucket(event-images)의 banners/ 경로에 둔다. 장소 사진(places/)과 같은 방식이다.
create table public.home_banners (
  id uuid primary key default gen_random_uuid(),
  -- 이미지 대체 텍스트이자 관리자 목록의 이름. 글자가 이미지 안에 있으므로 이미지에 쓴 문구를 그대로 적는다.
  title text not null check (char_length(title) between 1 and 120),
  -- http(s) 주소는 새 탭으로, 사이트 안 경로(/notices/…)는 같은 탭으로 연다. "//"로 시작하는 주소는 다른 사이트라 막는다.
  -- 브라우저는 \를 /로 읽어 "/\evil.com"도 다른 사이트로 열므로 역슬래시(chr(92))가 든 주소도 막는다.
  link_url text not null check (
    char_length(link_url) between 1 and 2000
    and strpos(link_url, chr(92)) = 0
    and (link_url ~ '^https?://[^\s]+$' or link_url ~ '^/([^/\s][^\s]*)?$')
  ),
  -- 우리 Storage에 올린 WebP 주소. 로컬 샘플은 사이트 안 정적 파일(/sample-banners/…)이다.
  mobile_image_url text not null check (
    mobile_image_url ~ '^(https?://|/[^/])' and strpos(mobile_image_url, chr(92)) = 0
  ),
  desktop_image_url text check (
    desktop_image_url ~ '^(https?://|/[^/])' and strpos(desktop_image_url, chr(92)) = 0
  ),
  is_published boolean not null default false,
  -- 마지막으로 공개로 바꾼 때. 공개 배너의 순서(최근 것이 앞) 기준이다.
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint home_banners_published_at_required check (not is_published or published_at is not null)
);

create index home_banners_public_idx on public.home_banners (published_at desc) where is_published;

create trigger set_home_banners_updated_at before update on public.home_banners
for each row execute function public.set_updated_at();

alter table public.home_banners enable row level security;

create policy "Published home banners are public" on public.home_banners
for select to anon, authenticated
using (is_published = true);

create policy "Admins read home banners" on public.home_banners
for select to authenticated using ((select public.is_admin()));
create policy "Admins create home banners" on public.home_banners
for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update home banners" on public.home_banners
for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete home banners" on public.home_banners
for delete to authenticated using ((select public.is_admin()));

-- Supabase는 새 table에 anon·authenticated의 모든 권한을 기본으로 준다. 쓰는 것만 남긴다.
revoke all on table public.home_banners from anon, authenticated;
grant select on table public.home_banners to anon, authenticated;
grant insert, update, delete on table public.home_banners to authenticated;
