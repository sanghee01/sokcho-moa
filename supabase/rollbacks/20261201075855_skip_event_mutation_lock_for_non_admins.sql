-- 되돌리기: supabase/migrations/20261201075855_skip_event_mutation_lock_for_non_admins.sql
-- 함수 본문만 20260803015356의 정의로 되돌린다. 데이터는 바뀌지 않는다.
-- 되돌리면 관리자가 아닌 로그인 사용자의 쓰기 시도도 다시 전역 잠금을 잡는다.
create or replace function public.serialize_event_collection_mutations()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(
    hashtextextended('sokcho-moa:event-collection-mutations:v1', 0)
  );
  return null;
end;
$$;

revoke all on function public.serialize_event_collection_mutations() from public, anon, authenticated, service_role;
