-- 방문자 계정 테이블(profiles, saved_places, saved_events)의 제약과 권한을 확인한다.
-- 로그인한 방문자는 자기 행만 읽고 쓴다. 남의 행은 오류 없이 0행이 되므로 행 수와 실제 데이터를 함께 확인한다.
-- anon은 grant가 없어 0행이 아니라 권한 오류(42501)여야 한다.
-- seed에는 관리자 말고 다른 사용자를 넣을 수 없어(seed.sql의 보호 장치) 방문자 계정은 이 test 안에서 만든다.
begin;
select plan(69);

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

-- a1: 시험 주인공, b2: 다른 방문자, c3: 프로필이 없는 방문자, d4: 관리자, e5: 닉네임 경계값 확인용
insert into auth.users (id, email, aud, role)
values
  ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', 'accounts-me@example.com', 'authenticated', 'authenticated'),
  ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'accounts-other@example.com', 'authenticated', 'authenticated'),
  ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'accounts-no-profile@example.com', 'authenticated', 'authenticated'),
  ('d4d4d4d4-d4d4-4d4d-8d4d-d4d4d4d4d4d4', 'accounts-admin@example.com', 'authenticated', 'authenticated'),
  ('e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5', 'accounts-boundary@example.com', 'authenticated', 'authenticated');
insert into public.admin_users (user_id, email)
values ('d4d4d4d4-d4d4-4d4d-8d4d-d4d4d4d4d4d4', 'accounts-admin@example.com');

insert into public.places (id, slug, name, category, latitude, longitude, is_published)
values
  ('00000000-0000-4000-8000-0000000010b1', 'pgtap-accounts-place-1', '저장할 명소 1', 'landmark', 38.2, 128.6, true),
  ('00000000-0000-4000-8000-0000000010b2', 'pgtap-accounts-place-2', '저장할 명소 2', 'landmark', 38.2, 128.6, true);
insert into public.events (id, slug, title, category, source_name, source_url, review_status, event_start_at, published_at)
values
  ('00000000-0000-4000-8000-0000000010a1', 'pgtap-accounts-event-1', '저장할 행사 1', 'festival', '기관', 'https://example.com/pgtap-accounts-event-1', 'published', now(), now()),
  ('00000000-0000-4000-8000-0000000010a2', 'pgtap-accounts-event-2', '저장할 행사 2', 'festival', '기관', 'https://example.com/pgtap-accounts-event-2', 'published', now(), now());

-- 다른 방문자(b2)의 프로필과 저장 행. updated_at은 trigger가 바꾸는지 보려고 옛 날짜로 넣는다.
insert into public.profiles (id, nickname, created_at, updated_at)
values ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'SeaBear', '2000-01-01T00:00:00Z', '2000-01-01T00:00:00Z');
insert into public.saved_places (user_id, place_id)
values ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', '00000000-0000-4000-8000-0000000010b1');
insert into public.saved_events (user_id, event_id)
values ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', '00000000-0000-4000-8000-0000000010a1');

-- 1. 닉네임 규칙: 2~12자, 한글(완성형)·영문·숫자. DB 제약이라 어떤 경로로 써도 같다(여기서는 table 소유자로 확인).
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '곰')$$,
  '23514', null,
  '1자 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '가나다라마바사아자차카타파')$$,
  '23514', null,
  '13자 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '바다 곰')$$,
  '23514', null,
  '공백이 든 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '바다곰!')$$,
  '23514', null,
  '기호가 든 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'ㅋㅋㅋ')$$,
  '23514', null,
  '자음·모음만으로 된 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '바다🌊')$$,
  '23514', null,
  '이모지가 든 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '바다１２')$$,
  '23514', null,
  '전각 숫자가 든 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'café')$$,
  '23514', null,
  '악센트가 붙은 영문자가 든 닉네임은 저장할 수 없다'
);
select lives_ok(
  $$insert into public.profiles (id, nickname) values ('e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5', '곰돌')$$,
  '대조군: 2자 닉네임은 저장한다'
);
select lives_ok(
  $$update public.profiles set nickname = '가힣azAZ09설악산길' where id = 'e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5'$$,
  '대조군: 한글·영문·숫자를 섞은 12자 닉네임은 저장한다'
);

-- 2. 사칭 낱말: 낱말이 들어 있기만 해도, 영문 대소문자가 달라도 막는다.
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '관리자')$$,
  '23514', null,
  '"관리자"는 닉네임으로 쓸 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '운영자1')$$,
  '23514', null,
  '"운영자"가 든 닉네임은 쓸 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '속초모아팬')$$,
  '23514', null,
  '"속초모아"가 든 닉네임은 쓸 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'xAdMiNx')$$,
  '23514', null,
  '"admin"은 대소문자를 섞어도 쓸 수 없다'
);

-- 3. 닉네임 중복: 영문 대소문자만 다른 것도 같은 닉네임이다.
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'SeaBear')$$,
  '23505', null,
  '이미 있는 닉네임은 저장할 수 없다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'seabear')$$,
  '23505', null,
  '대소문자만 다른 닉네임도 저장할 수 없다'
);

-- 4. 방문자(anon): 세 테이블 모두 grant가 없어 권한 오류가 난다.
set local role anon;
select throws_ok($$select id from public.profiles$$, '42501', null, 'anon은 프로필을 읽을 수 없다');
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '익명손님')$$,
  '42501', null,
  'anon은 프로필을 만들 수 없다'
);
select throws_ok(
  $$update public.profiles set nickname = '변조' where id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'$$,
  '42501', null,
  'anon은 프로필을 고칠 수 없다'
);
select throws_ok($$select place_id from public.saved_places$$, '42501', null, 'anon은 저장한 장소를 읽을 수 없다');
select throws_ok(
  $$insert into public.saved_places (user_id, place_id) values ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', '00000000-0000-4000-8000-0000000010b2')$$,
  '42501', null,
  'anon은 장소를 저장할 수 없다'
);
select throws_ok(
  $$delete from public.saved_places where user_id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'$$,
  '42501', null,
  'anon은 저장한 장소를 지울 수 없다'
);
select throws_ok($$select event_id from public.saved_events$$, '42501', null, 'anon은 저장한 행사를 읽을 수 없다');
select throws_ok(
  $$insert into public.saved_events (user_id, event_id) values ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', '00000000-0000-4000-8000-0000000010a2')$$,
  '42501', null,
  'anon은 행사를 저장할 수 없다'
);
select throws_ok(
  $$delete from public.saved_events where user_id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'$$,
  '42501', null,
  'anon은 저장한 행사를 지울 수 없다'
);
reset role;

-- 5. 로그인한 방문자(a1): 자기 행만 읽고 쓴다.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1","role":"authenticated"}', true);

-- 프로필
select lives_ok(
  $$insert into public.profiles (id, nickname) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '동명항고래')$$,
  '내 프로필을 만든다'
);
select throws_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', '남의프로필')$$,
  '42501', null,
  '남의 id로 프로필을 만들 수 없다'
);
select results_eq(
  $$select nickname from public.profiles$$,
  array['동명항고래'],
  '프로필은 내 행만 보인다(다른 사람 것은 0행)'
);
select is(
  pg_temp.affected_rows($$update public.profiles set nickname = '설악다람쥐' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$),
  1,
  '내 닉네임을 바꾼다(1행)'
);
select is(
  pg_temp.affected_rows($$update public.profiles set nickname = '변조' where id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'$$),
  0,
  '남의 닉네임은 바꿀 수 없다(0행)'
);
select throws_ok(
  $$update public.profiles set nickname = 'SEABEAR' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$,
  '23505', null,
  '닉네임을 바꿀 때도 대소문자만 다른 남의 닉네임은 쓸 수 없다'
);
select throws_ok(
  $$update public.profiles set nickname = '속초모아' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$,
  '23514', null,
  '닉네임을 바꿀 때도 사칭 낱말은 쓸 수 없다'
);
select throws_ok(
  $$update public.profiles set id = 'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$,
  '42501', null,
  '내 프로필의 주인을 남으로 바꿀 수 없다'
);
select throws_ok(
  $$update public.profiles set created_at = '2000-01-01T00:00:00Z' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$,
  '42501', null,
  '가입한 때를 고칠 수 없다'
);
select throws_ok(
  $$delete from public.profiles where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$,
  '42501', null,
  '프로필만 따로 지울 수 없다(탈퇴할 때 함께 지워진다)'
);

-- 저장한 장소
select lives_ok(
  $$insert into public.saved_places (user_id, place_id) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010b1')$$,
  '장소를 저장한다'
);
select throws_ok(
  $$insert into public.saved_places (user_id, place_id) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010b1')$$,
  '23505', null,
  '같은 장소를 두 번 저장할 수 없다'
);
select throws_ok(
  $$insert into public.saved_places (user_id, place_id) values ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', '00000000-0000-4000-8000-0000000010b2')$$,
  '42501', null,
  '남의 user_id로 장소를 저장할 수 없다'
);
select throws_ok(
  $$insert into public.saved_places (user_id, place_id) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010ff')$$,
  '23503', null,
  '없는 장소는 저장할 수 없다'
);
select throws_ok(
  $$insert into public.saved_places (user_id, place_id, created_at) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010b2', '2000-01-01T00:00:00Z')$$,
  '42501', null,
  '저장한 때를 직접 정할 수 없다'
);
select results_eq(
  $$select user_id, place_id from public.saved_places$$,
  $$values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'::uuid, '00000000-0000-4000-8000-0000000010b1'::uuid)$$,
  '저장한 장소는 내 행만 보인다(같은 장소를 저장한 남의 행은 0행)'
);
select throws_ok(
  $$update public.saved_places set place_id = '00000000-0000-4000-8000-0000000010b2' where user_id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$,
  '42501', null,
  '저장 행은 고칠 수 없다(저장은 insert, 해제는 delete)'
);
select is(
  pg_temp.affected_rows($$delete from public.saved_places where user_id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'$$),
  0,
  '남이 저장한 장소는 지울 수 없다(0행)'
);
select lives_ok(
  $$insert into public.saved_places (user_id, place_id) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010b2')$$,
  '두 번째 장소를 저장한다'
);
select is(
  pg_temp.affected_rows($$delete from public.saved_places where user_id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' and place_id = '00000000-0000-4000-8000-0000000010b2'$$),
  1,
  '내가 저장한 장소를 해제한다(1행)'
);
select throws_ok(
  $$truncate public.saved_places$$,
  '42501', null,
  'RLS를 거치지 않는 truncate는 할 수 없다'
);

-- 저장한 행사
select lives_ok(
  $$insert into public.saved_events (user_id, event_id) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010a1')$$,
  '행사를 저장한다'
);
select throws_ok(
  $$insert into public.saved_events (user_id, event_id) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010a1')$$,
  '23505', null,
  '같은 행사를 두 번 저장할 수 없다'
);
select throws_ok(
  $$insert into public.saved_events (user_id, event_id) values ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', '00000000-0000-4000-8000-0000000010a2')$$,
  '42501', null,
  '남의 user_id로 행사를 저장할 수 없다'
);
select results_eq(
  $$select user_id, event_id from public.saved_events$$,
  $$values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'::uuid, '00000000-0000-4000-8000-0000000010a1'::uuid)$$,
  '저장한 행사는 내 행만 보인다(같은 행사를 저장한 남의 행은 0행)'
);
select throws_ok(
  $$update public.saved_events set event_id = '00000000-0000-4000-8000-0000000010a2' where user_id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'$$,
  '42501', null,
  '저장한 행사 행도 고칠 수 없다'
);
select is(
  pg_temp.affected_rows($$delete from public.saved_events where user_id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'$$),
  0,
  '남이 저장한 행사는 지울 수 없다(0행)'
);
select lives_ok(
  $$insert into public.saved_events (user_id, event_id) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', '00000000-0000-4000-8000-0000000010a2')$$,
  '두 번째 행사를 저장한다'
);
select is(
  pg_temp.affected_rows($$delete from public.saved_events where user_id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' and event_id = '00000000-0000-4000-8000-0000000010a2'$$),
  1,
  '내가 저장한 행사를 해제한다(1행)'
);

-- 6. 다른 방문자(b2): 닉네임을 바꾸면 updated_at이 trigger로 바뀐다.
select set_config('request.jwt.claims', '{"sub":"b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2","role":"authenticated"}', true);
select is(
  pg_temp.affected_rows($$update public.profiles set nickname = 'SeaBear2' where id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'$$),
  1,
  '대조군: 본인은 자기 닉네임을 바꾼다(1행)'
);
select ok(
  (select updated_at > '2000-01-01T00:00:00Z'::timestamptz and created_at = '2000-01-01T00:00:00Z'::timestamptz
   from public.profiles where id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'),
  '닉네임을 바꾸면 updated_at만 바뀌고 created_at은 그대로다'
);

-- 7. 관리자(d4): 관리자 세션이어도 남의 프로필·저장 목록은 열리지 않는다.
select set_config('request.jwt.claims', '{"sub":"d4d4d4d4-d4d4-4d4d-8d4d-d4d4d4d4d4d4","role":"authenticated"}', true);
select is((select public.is_admin()), true, '대조군: d4는 관리자다');
select is((select count(*)::int from public.profiles), 0, '관리자 세션도 남의 프로필을 읽지 못한다');
select is((select count(*)::int from public.saved_places), 0, '관리자 세션도 남이 저장한 장소를 읽지 못한다');
select is((select count(*)::int from public.saved_events), 0, '관리자 세션도 남이 저장한 행사를 읽지 못한다');
reset role;

-- 8. 실제 데이터가 그대로인지 RLS 밖(테스트 소유자)에서 확인한다.
select results_eq(
  $$select id, nickname from public.profiles order by nickname collate "C"$$,
  $$values
    ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'::uuid, 'SeaBear2'),
    ('e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5'::uuid, '가힣azAZ09설악산길'),
    ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'::uuid, '설악다람쥐')$$,
  '프로필은 본인이 바꾼 것만 바뀌었고, 남의 id로 만든 행이 없다'
);
select results_eq(
  $$select user_id, place_id from public.saved_places order by user_id$$,
  $$values
    ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'::uuid, '00000000-0000-4000-8000-0000000010b1'::uuid),
    ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'::uuid, '00000000-0000-4000-8000-0000000010b1'::uuid)$$,
  '저장한 장소는 각자 저장한 것만 남아 있다'
);
select results_eq(
  $$select user_id, event_id from public.saved_events order by user_id$$,
  $$values
    ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'::uuid, '00000000-0000-4000-8000-0000000010a1'::uuid),
    ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'::uuid, '00000000-0000-4000-8000-0000000010a1'::uuid)$$,
  '저장한 행사는 각자 저장한 것만 남아 있다'
);

-- 9. 함께 지워짐: 사용자를 지우면 프로필·저장 행이, 장소·행사를 지우면 그 저장 행이 사라진다.
delete from auth.users where id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2';
select is(
  (select count(*)::int from public.profiles where id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'),
  0,
  '사용자를 지우면 프로필이 함께 지워진다'
);
select is(
  (select count(*)::int from public.saved_places where user_id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2')
    + (select count(*)::int from public.saved_events where user_id = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'),
  0,
  '사용자를 지우면 저장한 장소·행사가 함께 지워진다'
);
select lives_ok(
  $$insert into public.profiles (id, nickname) values ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'seabear2')$$,
  '탈퇴한 사람의 닉네임은 바로 다른 사람이 쓸 수 있다'
);
delete from public.places where id = '00000000-0000-4000-8000-0000000010b1';
select is(
  (select count(*)::int from public.saved_places where place_id = '00000000-0000-4000-8000-0000000010b1'),
  0,
  '장소를 지우면 그 장소를 저장한 행이 함께 지워진다'
);
delete from public.events where id = '00000000-0000-4000-8000-0000000010a1';
select is(
  (select count(*)::int from public.saved_events where event_id = '00000000-0000-4000-8000-0000000010a1'),
  0,
  '행사를 지우면 그 행사를 저장한 행이 함께 지워진다'
);
select is(
  (select count(*)::int from public.profiles where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'),
  1,
  '대조군: 저장한 것이 지워져도 프로필은 남는다'
);

select * from finish();
rollback;
