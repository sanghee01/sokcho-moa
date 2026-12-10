-- 되돌리기: supabase/migrations/20261209073750_add_home_banners.sql
-- 되돌리면 정보가 사라진다: 관리자가 등록한 모든 홈 배너(이름·링크·이미지 주소·공개 여부).
-- 되돌리기 전에 아래 조회 결과를 CSV로 내려받아 둔다. 이미지 파일(event-images bucket의 banners/)은 table과 따로 남는다.
--   select * from public.home_banners;

drop table public.home_banners;
