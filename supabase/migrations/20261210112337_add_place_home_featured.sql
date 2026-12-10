-- 홈 "요즘 속초 가볼만한 곳"에 실을 장소를 관리자 화면에서 고르게 한다(2026-12-10 사용자 결정).
-- 그전에는 코드 설정 파일(HOME_FEATURED_PLACE_SLUGS)에 slug를 적어 배포해야 바꿀 수 있었다.
-- 최대 4곳은 관리자 server action이 막는다(features/places/admin/actions.ts의 setPlaceHomeFeaturedAction).
-- 홈에서의 순서는 가볼만한 곳 목록 순서(분류 → 지역 → 이름)를 따르므로 순서 칸은 두지 않는다.
-- 표에 대한 권한(grant·RLS)은 places 전체에 이미 있어 새 칸도 같은 규칙을 따른다: 방문자는 공개 장소의 값을 읽기만 하고, 관리자만 바꾼다.
alter table public.places
  add column home_featured boolean not null default false;

comment on column public.places.home_featured is '홈 "요즘 속초 가볼만한 곳"에 싣는 장소(최대 4곳, 관리자 화면 "홈 노출")';

-- 지금 코드 설정 파일에 적힌 4곳을 그대로 옮겨, 배포 전후로 홈에 보이는 장소가 바뀌지 않게 한다.
update public.places set home_featured = true
where slug in ('laser-attack-sokcho', 'dynamic-maze-sokcho', 'cheoksan-oncheonjang', 'cookie-castle');
