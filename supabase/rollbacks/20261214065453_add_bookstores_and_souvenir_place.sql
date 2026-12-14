-- 되돌리기: supabase/migrations/20261214065453_add_bookstores_and_souvenir_place.sql
-- 이번에 넣은 책방·북카페와 다다몽을 지운다. bookstore 분류 check는 바꾸지 않는다.
-- 적용 뒤 관리자가 소개를 고친 행은 지우지 않는다.
-- 되돌리기 전에 장소 전체를 CSV로 내려받아 둔다: select * from public.places;

delete from public.places where id = '20000000-0000-4000-8000-000000000321' and description is not distinct from '속초 교동 수복로에 있는 동네 서점이에요. 3대째 지역 서점으로 운영해요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000322' and description is not distinct from '1984년에 문을 연 속초의 서점이에요. 책과 사람이 함께하는 공간으로 운영해요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000323' and description is not distinct from '속초 동명동의 독립서점이에요. 책을 읽고, 북스테이로 머물 수 있어요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000324' and description is not distinct from '칠성조선소 부지 안에 있는 독립서점이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000325' and description is not distinct from '설악산자생식물원 옆 바람꽃마을길에 있는 북카페예요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000326' and description is not distinct from '설악산 자락의 설악산책 안에 있는 산&책이에요. 1층에는 신간과 장르별 책, 2층에는 원서와 예술 책이 있고, 앉아서 책을 볼 수 있어요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000327' and description is not distinct from '속초 중앙동의 중고서점이에요. 헌책을 사고팔아요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000328' and description is not distinct from '속초 교동 배움터길에 있는 서점이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000329' and description is not distinct from '양양 물치항 마을의 독립서점이에요. 책과 지역에서 만든 소품을 함께 둬요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000330' and description is not distinct from '양양읍 양양로에 있는 서점이에요. 강원특별자치도교육청 희망도서 바로대출 협약서점이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000331' and description is not distinct from '고성 교암리 바닷가 마을에 있는 작은 서점이에요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000332' and description is not distinct from '거진 바닷가의 독립서점이에요. 과학책과 시집을 한 서가에 둬요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000333' and description is not distinct from '직접 그린 일러스트로 문구와 굿즈를 만드는 속초 상점이에요. 포스터, 자석, 천 제품을 팔아요.';
