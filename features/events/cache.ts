import { revalidatePath, updateTag } from "next/cache";
import { EVENT_LIST_PATH } from "@/features/events/model/browse-url";
import { isEventCategory } from "@/features/events/model/taxonomy";
import { eventTopicPath, eventTopics } from "@/features/events/model/topics";
import { EVENT_RSS_PATH } from "@/features/events/rss";

/** 공개 행사 목록 캐시의 tag. 조회(queries.ts)와 무효화(이 파일)가 같은 이름을 쓴다. */
export const PUBLIC_EVENTS_CACHE_TAG = "public-events";

/** 행사가 바뀌면 다시 만들어야 하는 공개 경로. 무효화 경로의 원본은 이 함수 하나다. */
function publicEventPaths(slug?: string | null) {
  // 홈(/)의 "이번 주 속초 행사"·배너와 행사 목록(/events)을 함께 다시 만든다(2026-12-09 홈 개편).
  const paths = ["/", EVENT_LIST_PATH, "/map", "/sitemap.xml", EVENT_RSS_PATH, ...eventTopics.map((topic) => topic.path)];
  if (slug) paths.push(`/events/${slug}`);
  return paths;
}

/**
 * 관리자 action에서 행사를 바꾼 직후 호출한다.
 * updateTag는 캐시를 즉시 만료시킨다. revalidateTag(…, "max")는 다음 요청에 이전 값을 먼저 보여 주므로,
 * 저장한 관리자가 공개 화면에서 바뀌기 전 내용을 볼 수 있었다.
 * 동적 경로 패턴(월별·장소 상세의 근처 행사)은 다음 방문 때만 온디맨드로 다시 만든다(2026-12-08).
 */
export function expirePublicEvents(slug?: string | null) {
  updateTag(PUBLIC_EVENTS_CACHE_TAG);
  for (const path of publicEventPaths(slug)) revalidatePath(path);
  revalidatePath("/months/[month]", "page");
  revalidatePath("/months/[month]/[category]", "page");
  revalidatePath("/places/[slug]", "page");
  revalidatePath("/admin");
}

/**
 * 달이 바뀐 뒤 이번 달·다음 달 링크와 사이트맵만 다시 만든다.
 * 행사 데이터는 그대로이므로 목록 캐시(updateTag)는 지우지 않는다(2026-12-08).
 */
export function expireMonthBoundary() {
  revalidatePath("/sitemap.xml");
  revalidatePath("/months/[month]", "page");
  revalidatePath("/months/[month]/[category]", "page");
}

/** IndexNow로 검색엔진에 알릴 경로: 홈, 행사 목록, 행사 상세, 그 행사가 속한 토픽 페이지. 분류가 아닌 값은 건너뛴다. */
export function eventIndexNowPaths(slug: string, categories: readonly unknown[] = []) {
  const paths = ["/", EVENT_LIST_PATH, `/events/${slug}`];
  for (const category of categories) {
    if (typeof category === "string" && isEventCategory(category)) paths.push(eventTopicPath(category));
  }
  return Array.from(new Set(paths));
}
