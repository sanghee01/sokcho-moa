import { revalidatePath, updateTag } from "next/cache";

export const PUBLIC_HOME_BANNERS_CACHE_TAG = "public-home-banners";

/**
 * 관리자가 배너를 바꾼 직후 호출한다(server action 전용).
 * 배너는 홈(/) 맨 위에만 있어 홈만 다시 만든다(2026-12-11 사용자 결정: 행사 목록 /events에서 뺌).
 */
export function expirePublicHomeBanners() {
  updateTag(PUBLIC_HOME_BANNERS_CACHE_TAG);
  revalidatePath("/");
}
