-- 방문자 계정이 생기면 authenticated 역할은 더 이상 관리자만이 아니다(2026-12-01 기존 권한 전수 점검).
-- 01~09가 이미 확인하는 것(table 직접 쓰기, 관리자 RPC, 숨긴 행 읽기) 말고, 점검에서 test가 없던 경로를 확인한다:
-- Storage 쓰기·비공개 bucket 읽기, 삭제 기록(재수집 제외)이 권한 오류의 차이로 새어 나가지 않는지.
-- RLS가 막는 update·delete는 오류 없이 0행이 되므로 바뀐 행 수와 실제 데이터를 함께 확인한다.
begin;
select plan(18);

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

-- 이 트랜잭션이 "행사 쓰기 전역 잠금"을 쥐고 있으면 1, 아니면 0. 잠금 key는 serialize_event_collection_mutations()와 같다.
create function pg_temp.event_mutation_lock_count()
returns integer
language sql
as $$
  select count(*)::int
  from pg_locks
  where locktype = 'advisory'
    and pid = pg_backend_pid()
    and ((classid::bigint << 32) | objid::bigint) = hashtextextended('sokcho-moa:event-collection-mutations:v1', 0);
$$;
grant execute on function pg_temp.event_mutation_lock_count() to authenticated;

insert into auth.users (id, email, aud, role)
values
  ('11aa11aa-11aa-411a-811a-11aa11aa11aa', 'audit-admin@example.com', 'authenticated', 'authenticated'),
  ('12ab12ab-12ab-412a-812a-12ab12ab12ab', 'audit-visitor@example.com', 'authenticated', 'authenticated');
insert into public.admin_users (user_id, email)
values ('11aa11aa-11aa-411a-811a-11aa11aa11aa', 'audit-admin@example.com');

insert into storage.objects (bucket_id, name)
values
  ('event-images', 'events/pgtap-audit.webp'),
  ('feedback-images', 'pgtap-audit-feedback.webp');

-- 지운 행사의 삭제 기록. 같은 slug로 다시 넣으려 하면 관리자·수집기는 "재수집 제외" 오류를 받는다.
insert into public.event_deletion_tombstones (id, original_event_id, original_title, original_slug, event_snapshot, deleted_by)
values ('00000000-0000-4000-8000-0000000011a1', '00000000-0000-4000-8000-0000000011a2', '지운 행사', 'pgtap-audit-deleted', '{}', '11aa11aa-11aa-411a-811a-11aa11aa11aa');
insert into public.event_deletion_identities (tombstone_id, identity_key, kind, source_namespace, identity_value)
select '00000000-0000-4000-8000-0000000011a1', identity.identity_key, identity.kind, identity.source_namespace, identity.identity_value
from public.event_deletion_identity_keys('pgtap-audit-deleted', null, null) as identity;

-- 관리자가 아닌 로그인 사용자
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"12ab12ab-12ab-412a-812a-12ab12ab12ab","role":"authenticated"}', true);
select is((select public.is_admin()), false, '대조군: 방문자는 관리자가 아니다');

-- 전역 잠금: 행사·출처·회차 쓰기는 statement trigger가 잠금 하나로 줄을 세운다(20260803015356).
-- statement trigger는 바뀐 행이 0행이어도 실행되므로, 방문자의 쓰기 시도가 관리자·수집기의 쓰기를 기다리게 하면 안 된다.
select is(
  pg_temp.affected_rows($$update public.events set title = title where false$$)
    + pg_temp.affected_rows($$update public.event_sources set external_id = external_id where false$$)
    + pg_temp.affected_rows($$delete from public.event_occurrences where false$$),
  0,
  '방문자의 행사·출처·회차 쓰기 시도는 0행이다'
);
select is(
  pg_temp.event_mutation_lock_count(),
  0,
  '방문자의 쓰기 시도는 행사 쓰기 전역 잠금을 잡지 않는다'
);

-- Storage
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-images', 'events/pgtap-audit-upload.webp')$$,
  '42501', null,
  '방문자는 행사 이미지를 올릴 수 없다'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('feedback-images', 'pgtap-audit-upload.webp')$$,
  '42501', null,
  '방문자는 의견 첨부 bucket에 직접 올릴 수 없다(서버만 올린다)'
);
select is_empty(
  $$select name from storage.objects where bucket_id = 'feedback-images'$$,
  '방문자는 남이 보낸 의견 첨부 이미지를 볼 수 없다'
);
select is(
  pg_temp.affected_rows($$update storage.objects set name = 'events/pgtap-audit-renamed.webp' where bucket_id = 'event-images' and name = 'events/pgtap-audit.webp'$$),
  0,
  '방문자는 행사 이미지를 바꿀 수 없다(0행)'
);
select is_empty(
  $$select id from storage.buckets$$,
  '방문자는 bucket 목록을 볼 수 없다'
);

-- 삭제 기록: 읽을 수 없고, 쓰기 거부의 오류로도 알아낼 수 없다.
select is((select count(*)::int from public.event_deletion_identities), 0, '방문자는 재수집 제외 식별 정보를 읽지 못한다');
select is(
  (select public.is_event_collection_excluded('pgtap-audit-deleted', null, null)),
  false,
  '방문자가 재수집 제외 확인 함수를 불러도 삭제 기록이 보이지 않는다'
);
select throws_ok(
  $$insert into public.events (slug, title, category, source_name, source_url) values ('pgtap-audit-fresh', '행사', 'festival', '기관', 'https://example.com/pgtap-audit-fresh')$$,
  '42501', 'new row violates row-level security policy for table "events"',
  '방문자의 행사 insert는 RLS가 거부한다'
);
select throws_ok(
  $$insert into public.events (slug, title, category, source_name, source_url) values ('pgtap-audit-deleted', '행사', 'festival', '기관', 'https://example.com/pgtap-audit-deleted')$$,
  '42501', 'new row violates row-level security policy for table "events"',
  '삭제 기록이 있는 slug여도 방문자는 같은 거부를 받는다(지운 행사인지 알 수 없다)'
);

-- 대조군: 관리자는 같은 요청에서 실제 권한과 "재수집 제외" 오류를 받는다.
select set_config('request.jwt.claims', '{"sub":"11aa11aa-11aa-411a-811a-11aa11aa11aa","role":"authenticated"}', true);
select is(
  pg_temp.affected_rows($$update public.events set title = title where false$$) + pg_temp.event_mutation_lock_count(),
  1,
  '대조군: 관리자의 행사 쓰기는 0행이어도 전역 잠금을 잡는다'
);
select throws_ok(
  $$insert into public.events (slug, title, category, source_name, source_url) values ('pgtap-audit-deleted', '행사', 'festival', '기관', 'https://example.com/pgtap-audit-deleted')$$,
  '23514', null,
  '대조군: 관리자는 삭제 기록이 있는 slug에서 재수집 제외 오류를 받는다'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-images', 'events/pgtap-audit-admin.webp')$$,
  '대조군: 관리자는 행사 이미지를 올릴 수 있다'
);
select results_eq(
  $$select name from storage.objects where bucket_id = 'feedback-images' and name = 'pgtap-audit-feedback.webp'$$,
  array['pgtap-audit-feedback.webp'],
  '대조군: 관리자는 의견 첨부 이미지를 볼 수 있다'
);
reset role;

-- 실제 데이터가 그대로인지 RLS 밖(테스트 소유자)에서 확인한다.
select results_eq(
  $$select name from storage.objects where name like '%pgtap-audit%' order by name$$,
  array['events/pgtap-audit-admin.webp', 'events/pgtap-audit.webp', 'pgtap-audit-feedback.webp'],
  '방문자가 올리거나 바꾼 파일이 없다'
);
select is(
  (select count(*)::int from public.events where slug like 'pgtap-audit-%'),
  0,
  '방문자와 재수집 제외 대상의 행사가 추가되지 않았다'
);

select * from finish();
rollback;
