-- 보안 점검(2026-12-14): 외부에서 직접 부를 필요가 없는 내부 DB 함수 권한을 최소화한다.
-- 1. lock_event_deletion_identity_keys는 SECURITY DEFINER RPC·트리거 내부에서만 쓰며 앱이 직접 호출하지 않는다.
--    authenticated가 PostgREST RPC로 임의 advisory lock을 걸 수 없도록 EXECUTE를 회수한다.
revoke execute on function public.lock_event_deletion_identity_keys(text, text, text) from authenticated;

-- 2. set_updated_at는 BEFORE UPDATE 트리거 전용 함수다(20261106084625의 default privileges 회수 이전에 생성됨).
--    불필요한 PUBLIC·anon·authenticated EXECUTE를 회수하고 다른 함수와 같이 search_path를 빈 값으로 고정한다.
revoke all on function public.set_updated_at() from public, anon, authenticated;
alter function public.set_updated_at() set search_path = '';
