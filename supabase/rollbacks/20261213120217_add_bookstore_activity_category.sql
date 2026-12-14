-- 되돌리기: supabase/migrations/20261213120217_add_bookstore_activity_category.sql
-- activity_category check에서 bookstore를 뺀다.
-- 이 분류로 저장된 장소가 있으면 check를 되돌리기 전에 분류를 바꾸거나 그 행을 따로 처리한다.
-- 되돌리기 전에 장소 전체를 CSV로 내려받아 둔다: select * from public.places;

alter table public.places drop constraint places_activity_category_check;
alter table public.places add constraint places_activity_category_check
  check (activity_category in ('water', 'exhibition', 'view', 'themepark', 'marine', 'experience', 'nature', 'souvenir'));
