-- 관리자가 아닌 로그인 사용자의 쓰기 시도가 "행사 쓰기 전역 잠금"을 잡지 않게 한다(2026-12-01 기존 권한 점검 후속, 사용자 결정).
-- 되돌리기: supabase/rollbacks/20261201075855_skip_event_mutation_lock_for_non_admins.sql
--
-- 배경: events·event_sources·event_occurrences의 쓰기는 statement trigger가 잠금 하나로 줄을 세운다(20260803015356).
-- statement trigger는 RLS보다 먼저, 바뀐 행이 0행이어도 실행된다. 지금까지 authenticated는 관리자뿐이라 문제가 없었지만,
-- 방문자 계정이 생기면 방문자가 `update events ... where false` 같은 요청을 보내는 것만으로 이 잠금을 잡아
-- 관리자 저장과 수집기의 쓰기를 그 요청이 끝날 때까지 기다리게 할 수 있다(데이터는 바뀌지 않는다).
--
-- 건너뛰어도 되는 이유: 관리자가 아닌 authenticated의 쓰기는 한 행도 바꾸지 못한다. insert는 RLS with check가 거부하고,
-- update·delete는 RLS using이 0행으로 만든다. 줄을 세울 쓰기 자체가 없다.
-- 같은 table의 row trigger(reject_tombstoned_event_insert 등)가 이미 같은 조건으로 건너뛴다.
-- service_role(수집기·서버)과 table 소유자는 role이 authenticated가 아니므로 지금처럼 잠금을 잡는다.
--
-- 운영 적용 전 확인(읽기 전용): 이 함수를 쓰는 trigger가 셋이어야 한다(events, event_sources, event_occurrences).
--   select tgrelid::regclass, tgname from pg_trigger
--   where tgfoid = 'public.serialize_event_collection_mutations()'::regprocedure and not tgisinternal;
create or replace function public.serialize_event_collection_mutations()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) = 'authenticated'
    and not (select public.is_admin())
  then
    return null;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('sokcho-moa:event-collection-mutations:v1', 0)
  );
  return null;
end;
$$;

-- create or replace는 기존 권한을 유지하지만, trigger로만 실행되는 함수임을 이 파일에서도 분명히 한다.
revoke all on function public.serialize_event_collection_mutations() from public, anon, authenticated, service_role;
