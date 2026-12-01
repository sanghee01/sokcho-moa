-- 되돌리기: supabase/migrations/20261201074637_add_profiles_and_saved_items.sql
-- 되돌리면 정보가 사라진다: 모든 방문자의 닉네임과 저장한 장소·행사 목록. 로그인 계정(auth.users)은 남는다.
-- 되돌리기 전에 아래 세 조회 결과를 CSV로 내려받아 둔다.
--   select * from public.profiles;
--   select * from public.saved_places;
--   select * from public.saved_events;
-- 코드가 이 table들을 읽으므로, 되돌릴 때는 닉네임·저장 기능을 쓰지 않는 코드를 먼저 배포한다.
-- table을 지우면 정책·index·trigger·grant도 함께 사라진다. public.set_updated_at()은 다른 table이 쓰므로 남긴다.

drop table public.saved_events;
drop table public.saved_places;
drop table public.profiles;
