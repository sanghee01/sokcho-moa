-- 되돌리기: supabase/migrations/20261214125154_harden_function_privileges.sql
-- 이 migration은 함수 실행 권한과 search_path만 바꾸므로 데이터 손실 없이 완전히 되돌릴 수 있다.

-- 2. set_updated_at 복구 (202607190001_initial_schema.sql과 같은 상태)
alter function public.set_updated_at() set search_path = public;
grant execute on function public.set_updated_at() to public, anon, authenticated;

-- 1. lock_event_deletion_identity_keys 복구 (20260803015356_prevent_deleted_event_recollection.sql과 같은 상태)
grant execute on function public.lock_event_deletion_identity_keys(text, text, text) to authenticated;
