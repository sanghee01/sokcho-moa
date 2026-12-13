-- 책방·북카페 분류를 소품·기념품 다음에 더한다(2026-12-13).
-- 책을 보러 가는 서점과 북카페만 이 분류다. 일반 카페, 음식점, 소품샵은 아니다.
-- 장소 행은 넣지 않는다. 장소 글과 등록은 분류가 운영에 반영된 뒤에 한다.

alter table public.places drop constraint places_activity_category_check;
alter table public.places add constraint places_activity_category_check
  check (activity_category in ('water', 'exhibition', 'view', 'themepark', 'marine', 'experience', 'nature', 'souvenir', 'bookstore'));
