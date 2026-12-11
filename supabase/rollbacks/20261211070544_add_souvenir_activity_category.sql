-- 되돌리기: supabase/migrations/20261211070544_add_souvenir_activity_category.sql
-- 소품·기념품 14곳을 지우고 activity_category check에서 souvenir를 뺀다.
-- 적용 뒤 관리자가 소개를 고친 행은 지우지 않는다. 그 행이 남으면 check를 되돌리기 전에 분류를 바꾸거나 따로 지운다.
-- 되돌리기 전에 장소 전체를 CSV로 내려받아 둔다: select * from public.places;

delete from public.places where id = '20000000-0000-4000-8000-000000000303' and description is not distinct from '속초의 장소를 캐릭터로 그린 엽서, 마그넷, 문구를 파는 2층 소품샵이에요. 매장에서 디자인한 굿즈를 고를 수 있어요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000304' and description is not distinct from '고양이 디자인의 생활 소품과 속초 기념품을 파는 소품샵이에요. 판매 금액 일부는 길고양이와 유기동물을 돕는 데 쓰여요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000305' and description is not distinct from '반지처럼 끼우는 거북이 소품 링부기를 손으로 만들어 파는 공방이에요. 손글씨, 모루인형처럼 원데이 클래스도 열려요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000306' and description is not distinct from '속초해변 근처 2층의 독립서점 겸 아트숍이에요. 그림 엽서, 책, 키링을 고를 수 있어요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000307' and description is not distinct from '수저받침, 그릇, 패브릭을 직접 만들어 파는 공방이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000308' and description is not distinct from '포스터, 카드, 문구, 리빙, 의류를 파는 소품샵이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000309' and description is not distinct from '조개와 바다유리로 소품을 만들어 파는 지하 공방이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000310' and description is not distinct from '캔들과 향 소품을 만들어 파는 공방이에요. 캔들 수업은 매장에 들르는 일과 따로 예약해요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000311' and description is not distinct from '속초관광수산시장 제3문 근처에서 기념품을 파는 가게예요. 예전 이름은 신기루상점이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000312' and description is not distinct from '속초 중앙시장 하나로마트 옆 2층에서 핸드메이드 소품과 마그넷을 파는 가게예요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000313' and description is not distinct from '인테리어 소품과 기념품을 팔고, 티셔츠에 그림을 붙여 가져갈 수 있는 소품샵이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000314' and description is not distinct from '속초 시내 선사로에 있는 디글디글 본점 소품샵이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000315' and description is not distinct from '인형, 키링, 엽서를 파는 양양읍 소품샵이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000316' and description is not distinct from '엽서, 문구, 작은 잡화를 파는 양양읍 소품샵이에요.';

alter table public.places drop constraint places_activity_category_check;
alter table public.places add constraint places_activity_category_check
  check (activity_category in ('water', 'exhibition', 'view', 'themepark', 'marine', 'experience', 'nature'));
