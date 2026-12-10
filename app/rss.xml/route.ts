import { getBlogPosts } from "@/features/blog/posts";
import { buildBlogRssItems } from "@/features/blog/seo";
import { getAllPublicEvents } from "@/features/events/queries";
import { buildEventsRssXml } from "@/features/events/rss";
import { getPublicEnv } from "@/lib/env";

// 정적으로 생성하고 관리자가 행사를 저장할 때 revalidatePath(features/events/cache.ts)로 온디맨드 갱신한다(2026-12-08).
export const dynamic = "force-static";

export async function GET() {
  const events = await getAllPublicEvents();
  const siteUrl = getPublicEnv().NEXT_PUBLIC_SITE_URL;
  // 블로그 글도 같은 피드에 싣는다. 글은 배포할 때만 바뀌므로 빌드 때 함께 들어간다(2026-12-09).
  return new Response(buildEventsRssXml(events, siteUrl, buildBlogRssItems(getBlogPosts(), siteUrl)), {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  });
}
