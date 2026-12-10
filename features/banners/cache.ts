import { revalidatePath, updateTag } from "next/cache";
import { EVENT_LIST_PATH } from "@/features/events/model/browse-url";

export const PUBLIC_HOME_BANNERS_CACHE_TAG = "public-home-banners";

/**
 * 관리자가 배너를 바꾼 직후 호출한다(server action 전용).
 * 배너는 홈(/) 맨 위와 행사 목록(/events)에서 보이므로 두 곳을 다시 만든다(2026-12-09 목록을 /events로 옮김).
 * 분야 페이지(/topics/*)는 같은 틀을 쓰지만 배너를 그리지 않는다(2026-12-08).
 */
export function expirePublicHomeBanners() {
  updateTag(PUBLIC_HOME_BANNERS_CACHE_TAG);
  revalidatePath("/");
  revalidatePath(EVENT_LIST_PATH);
}
