import "server-only";
import type { BlogLinkCategories } from "@/features/blog/components/blog-post-body";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

/**
 * 블로그 글을 만들 때(빌드)만 부르는 조회(2026-12-09 리뷰 반영).
 * 행사·장소의 공개 조회(getAllPublicEvents·getPublicPlaces)는 public-events·public-places 캐시 tag가 붙어,
 * 그대로 쓰면 관리자가 행사·장소를 저장할 때 블로그 글까지 무효화되고 다음 방문 때 서버에서 다시 그려진다.
 * 블로그는 배포 때만 바뀌는 완전 정적 페이지라 tag 없는 직접 조회를 쓴다. 그래서 링크의 공개 여부·분야는 다음 배포 때 바뀐다.
 * 공개 조건은 두 공개 조회와 같다: 세션 없는 publishable client(anon, RLS), 행사는 공개·데모 아님·시작 시각 있음(mapPublicEventRow가 빼는 행), 장소는 공개 + 가볼만한 곳 분류 있음(상세가 있는 장소).
 */
export async function getBlogLinkCategories(): Promise<BlogLinkCategories> {
  const client = createPublicSupabaseClient();
  const [events, places] = await Promise.all([
    client.from("events").select("slug, category").eq("review_status", "published").eq("is_demo", false).not("event_start_at", "is", null),
    client.from("places").select("slug, activity_category").eq("is_published", true).not("activity_category", "is", null),
  ]);
  if (events.error) throw new Error(`블로그 링크용 공개 행사를 불러오지 못했습니다: ${events.error.message}`);
  if (places.error) throw new Error(`블로그 링크용 공개 장소를 불러오지 못했습니다: ${places.error.message}`);
  return {
    events: new Map(events.data.map((row) => [row.slug, row.category])),
    places: new Map(places.data.flatMap((row) => (row.activity_category === null ? [] : [[row.slug, row.activity_category] as const]))),
  };
}
