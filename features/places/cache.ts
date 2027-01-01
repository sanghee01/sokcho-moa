import { revalidatePath, updateTag } from "next/cache";
import {
  ACTIVITY_LIST_PATH,
  activityCategoryPath,
  activityPlacePath,
  type ActivityCategory,
} from "@/features/places/model/activity";

export const PUBLIC_PLACES_CACHE_TAG = "public-places";

/** 장소를 공개·수정했을 때 검색엔진(IndexNow)에 알릴 주소: 상세와 그 장소가 보이는 목록·분류 페이지. */
export function placeIndexNowPaths(slug: string, category: ActivityCategory) {
  return [activityPlacePath(slug), ACTIVITY_LIST_PATH, activityCategoryPath(category)];
}

/**
 * 관리자가 명소를 바꾼 직후 호출한다(server action 전용).
 * updateTag는 캐시를 즉시 만료시켜, 저장한 사람이 다음 화면에서 이전 값을 보지 않게 한다.
 */
export function expirePublicPlaces() {
  updateTag(PUBLIC_PLACES_CACHE_TAG);
  // 즐길거리 목록·분류·상세(/places 아래 전부), 지도, sitemap을 다시 만든다(2026-12-08).
  // 홈(/)의 "요즘 속초 가볼만한 곳"도 장소 사진·운영 상태를 따르므로 함께 다시 만든다(2026-12-09 홈 개편).
  revalidatePath("/places", "layout");
  revalidatePath("/");
  revalidatePath("/map");
  // 행사 상세의 주변 명소도 공개 장소에서 정적으로 고른다(2027-01-01).
  revalidatePath("/events/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");
}
