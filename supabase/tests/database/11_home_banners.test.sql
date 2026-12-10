-- 홈 배너(home_banners) 권한과 값 제약을 확인한다(20261209073750).
-- 방문자는 공개한 배너만 읽고 쓰지 못한다. 관리자는 읽기·추가·수정·삭제를 모두 한다.
-- 허용 목록에 없는 로그인 사용자는 숨긴 배너를 보거나 바꾸지 못한다(RLS 거부는 0행이라 행 수로 확인한다).
begin;
select plan(22);

create function pg_temp.affected_rows(statement text)
returns integer
language plpgsql
as $$
declare
  affected integer;
begin
  execute statement;
  get diagnostics affected = row_count;
  return affected;
end;
$$;
grant execute on function pg_temp.affected_rows(text) to authenticated;

insert into auth.users (id, email, aud, role)
values
  ('93939393-9393-4393-8393-939393939393', 'banner-admin@example.com', 'authenticated', 'authenticated'),
  ('94949494-9494-4494-8494-949494949494', 'banner-visitor@example.com', 'authenticated', 'authenticated');
insert into public.admin_users (user_id, email)
values ('93939393-9393-4393-8393-939393939393', 'banner-admin@example.com');

insert into public.home_banners (id, title, link_url, mobile_image_url, is_published, published_at)
values
  ('00000000-0000-4000-8000-0000000011a1', '공개 배너', 'https://example.com/festival', 'https://example.com/m.webp', true, now()),
  ('00000000-0000-4000-8000-0000000011a2', '숨긴 배너', '/notices', 'https://example.com/m2.webp', false, null);

-- 제약: 공개한 배너에는 공개 시각이 있어야 하고, 링크는 http(s) 주소나 사이트 안 경로만 받는다.
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url, is_published) values ('시각 없음', '/', '/m.webp', true)$$,
  '23514', null,
  '공개 시각 없이 공개 상태로 저장할 수 없다'
);
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url) values ('스크립트', 'javascript:alert(1)', '/m.webp')$$,
  '23514', null,
  'javascript: 같은 주소는 링크로 저장할 수 없다'
);
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url) values ('다른 사이트', '//evil.example.com', '/m.webp')$$,
  '23514', null,
  '//로 시작하는 주소는 사이트 안 경로로 저장할 수 없다'
);
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url) values ('역슬래시', '/\evil.example.com', '/m.webp')$$,
  '23514', null,
  '브라우저가 //로 읽는 역슬래시 주소는 링크로 저장할 수 없다'
);
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url) values ('역슬래시 이미지', '/events', '/\evil.example.com/m.webp')$$,
  '23514', null,
  '역슬래시가 든 이미지 주소는 저장할 수 없다'
);
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url) values ('', '/', '/m.webp')$$,
  '23514', null,
  '이름 없이 저장할 수 없다'
);
select lives_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url, desktop_image_url) values ('대조군', '/events/demo', '/m.webp', 'https://example.com/d.webp')$$,
  '대조군: 사이트 안 경로와 이미지 주소면 저장한다'
);

-- 방문자(anon)
set local role anon;
select results_eq(
  -- seed의 샘플 배너와 섞이지 않게 이 test가 넣은 두 배너만 본다.
  $$select title from public.home_banners where id in ('00000000-0000-4000-8000-0000000011a1', '00000000-0000-4000-8000-0000000011a2') order by title$$,
  array['공개 배너'],
  'anon은 공개한 배너만 읽는다'
);
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url) values ('침입', '/', '/m.webp')$$,
  '42501', null,
  'anon은 배너를 추가할 수 없다'
);
select throws_ok(
  $$update public.home_banners set title = '변조' where id = '00000000-0000-4000-8000-0000000011a1'$$,
  '42501', null,
  'anon은 배너를 수정할 수 없다'
);
select throws_ok(
  $$delete from public.home_banners where id = '00000000-0000-4000-8000-0000000011a1'$$,
  '42501', null,
  'anon은 배너를 지울 수 없다'
);
reset role;

-- 관리자
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"93939393-9393-4393-8393-939393939393","role":"authenticated"}', true);
select is((select count(*)::int from public.home_banners where id = '00000000-0000-4000-8000-0000000011a2'), 1, '관리자는 숨긴 배너를 읽는다');
select lives_ok(
  $$insert into public.home_banners (id, title, link_url, mobile_image_url) values ('00000000-0000-4000-8000-0000000011a3', '새 배너', '/', '/m.webp')$$,
  '관리자는 배너를 만든다'
);
select is(pg_temp.affected_rows($$update public.home_banners set is_published = true, published_at = now() where id = '00000000-0000-4000-8000-0000000011a3'$$), 1, '관리자는 배너를 공개로 바꾼다');
select is(pg_temp.affected_rows($$delete from public.home_banners where id = '00000000-0000-4000-8000-0000000011a3'$$), 1, '관리자는 배너를 지운다');

-- 허용 목록에 없는 로그인 사용자
select set_config('request.jwt.claims', '{"sub":"94949494-9494-4494-8494-949494949494","role":"authenticated"}', true);
select is((select count(*)::int from public.home_banners where id = '00000000-0000-4000-8000-0000000011a2'), 0, '일반 사용자는 숨긴 배너를 읽지 못한다');
select is((select count(*)::int from public.home_banners where id = '00000000-0000-4000-8000-0000000011a1'), 1, '대조군: 일반 사용자도 공개한 배너는 읽는다');
select throws_ok(
  $$insert into public.home_banners (title, link_url, mobile_image_url) values ('침입', '/', '/m.webp')$$,
  '42501', null,
  '일반 사용자는 배너를 만들지 못한다'
);
select is(pg_temp.affected_rows($$update public.home_banners set title = '침입' where id = '00000000-0000-4000-8000-0000000011a1'$$), 0, '일반 사용자는 배너를 고치지 못한다');
select is(pg_temp.affected_rows($$delete from public.home_banners where id = '00000000-0000-4000-8000-0000000011a1'$$), 0, '일반 사용자는 배너를 지우지 못한다');
reset role;

-- 정책이 정해 둔 역할에만 걸려 있는지(10번 test가 for all·RLS 누락을 함께 본다).
select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'home_banners'),
  5,
  '홈 배너 정책은 공개 읽기 1개 + 관리자 작업별 4개다'
);
select ok(
  not has_table_privilege('anon', 'public.home_banners', 'INSERT'),
  'anon에는 쓰기 권한(grant)이 없다'
);

select * from finish();
rollback;
