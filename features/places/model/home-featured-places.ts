// 홈의 "요즘 많이 찾는 가볼만한 곳"(2026-12-09 홈 개편).
import { selectActivityPlaces } from "@/features/places/model/activity";
import type { ActivityPlace, Place } from "@/features/places/model/place";
import { selectPlacePhoto } from "@/features/places/model/place-photo";

/**
 * 운영자가 고른 4곳의 slug(장소 상세 주소 /places/<slug>의 끝). 한 달에 한 번 이 배열만 바꾼다.
 * DB·관리자 화면을 바꾸지 않으려고 코드에 둔다(2026-12-09 사용자 결정). 바꾼 뒤 배포하면 홈이 다시 만들어진다.
 * 적은 곳은 공개·운영 중이면 사진이 없어도 싣는다(2026-12-10 사용자 결정, 가볼만한 곳 목록과 같이 사진 자리 없이 글만 보임).
 * 없거나 운영 중이 아니면 그 자리는 사진 있는 다른 장소로 채운다(selectHomeFeaturedPlaces).
 * 2026-12: 레이저어택 속초점, 다이나믹메이즈 속초, 척산온천장, 과자의성
 */
export const HOME_FEATURED_PLACE_SLUGS = [
  "laser-attack-sokcho",
  "dynamic-maze-sokcho",
  "cheoksan-oncheonjang",
  "cookie-castle",
] as const;

export const HOME_FEATURED_PLACE_LIMIT = 4;

/** 운영자가 고른 곳을 실을 조건: 가볼만한 곳 목록에 있고(공개·분류 있음) 정상 운영 중이다. */
function isOpen(place: ActivityPlace) {
  return place.operationStatus === "open";
}

/** 빈 자리를 채울 곳의 조건: 운영 중이고, 운영자가 고르지 않은 곳이라 목록 줄에 보일 사진(썸네일)까지 있어야 한다. */
function canFillOnHome(place: ActivityPlace) {
  return isOpen(place) && selectPlacePhoto(place)?.thumbnailUrl != null;
}

/**
 * 고른 slug 순서대로 운영 중인 곳을 먼저 두고, 모자란 자리는 가볼만한 곳 목록 순서(분류 → 지역 → 이름)로 사진 있는 곳을 채운다.
 */
export function selectHomeFeaturedPlaces(
  places: readonly Place[],
  slugs: readonly string[] = HOME_FEATURED_PLACE_SLUGS,
  limit = HOME_FEATURED_PLACE_LIMIT,
): ActivityPlace[] {
  const activityPlaces = selectActivityPlaces(places).filter(isOpen);
  const picked = [...new Set(slugs)].flatMap((slug) => activityPlaces.filter((place) => place.slug === slug));
  const fillers = activityPlaces.filter((place) => !picked.includes(place) && canFillOnHome(place));
  return [...picked, ...fillers].slice(0, limit);
}
