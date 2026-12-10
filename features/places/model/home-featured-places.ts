// 홈의 "요즘 속초 가볼만한 곳"(2026-12-09 홈 개편, 2026-12-10 관리자 "홈 노출"로 고르게 바꿈).
import { activityCategories, selectActivityPlaces } from "@/features/places/model/activity";
import type { ActivityPlace, Place } from "@/features/places/model/place";
import { selectPlacePhoto } from "@/features/places/model/place-photo";

/** 홈 구역 제목. 오너가 아직 확인 중이라 바뀔 수 있어 한 곳에 둔다(2026-12-10). */
export const HOME_FEATURED_PLACES_TITLE = "요즘 속초 가볼만한 곳";

/** 홈에 싣는 장소 수이자 관리자가 "홈 노출"을 켤 수 있는 최대 수. 모바일 가로 한 줄·데스크톱 4열이 빈칸 없이 찬다. */
export const HOME_FEATURED_PLACE_LIMIT = 4;

/** 관리자 장소 목록의 "홈 노출만 보기" 주소 값(`/admin?tab=places&filter=home-featured`, 2026-12-11). */
export const HOME_FEATURED_FILTER = "home-featured";

/** 지금 켜 둔 수(featuredCount, 이번에 켤 곳은 빼고 센 수)로 한 곳을 더 켤 수 있는지. 관리자 화면과 server action이 함께 쓴다. */
export function canTurnOnHomeFeatured(featuredCount: number) {
  return featuredCount < HOME_FEATURED_PLACE_LIMIT;
}

function isOpenOnSite(place: ActivityPlace) {
  return place.isPublished && place.operationStatus === "open";
}

/** 빈 자리를 채울 곳: 운영 중이고, 관리자가 고르지 않은 곳이라 카드에 보일 사진(썸네일)까지 있어야 한다. */
function canFillOnHome(place: ActivityPlace) {
  return isOpenOnSite(place) && selectPlacePhoto(place)?.thumbnailUrl != null;
}

/**
 * 관리자가 "홈 노출"을 켠 곳 중 공개·운영 중인 곳을 먼저 싣는다. 사진이 없어도 싣는다(2026-12-10 사용자 결정).
 * 모자란 자리는 아직 없는 분류마다 1곳씩(분류 순서) 운영 중이며 사진 있는 곳으로 채우고(명세 2-3), 그래도 모자라면 남은 곳을 목록 순서로 채운다.
 * 순서는 모두 가볼만한 곳 목록 순서(분류 → 지역 → 이름)를 따른다. 그래서 DB에 순서 칸을 두지 않았다.
 */
export function selectHomeFeaturedPlaces(places: readonly Place[], limit = HOME_FEATURED_PLACE_LIMIT): ActivityPlace[] {
  const listed = selectActivityPlaces(places);
  const featured = listed.filter((place) => place.homeFeatured && isOpenOnSite(place)).slice(0, limit);
  const fillers = listed.filter((place) => !featured.includes(place) && canFillOnHome(place));
  const usedCategories = new Set(featured.map((place) => place.activityCategory));
  const categoryFillers = activityCategories.flatMap((category) => {
    if (usedCategories.has(category)) return [];
    const first = fillers.find((place) => place.activityCategory === category);
    return first ? [first] : [];
  });
  const restFillers = fillers.filter((place) => !categoryFillers.includes(place));
  return [...featured, ...categoryFillers, ...restFillers].slice(0, limit);
}
