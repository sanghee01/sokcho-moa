import { getAllPublicEvents } from "@/features/events/queries";
import { buildEventsRssXml } from "@/features/events/rss";
import { getPublicEnv } from "@/lib/env";

// 정적으로 생성하고 관리자가 행사를 저장할 때 revalidatePath(features/events/cache.ts)로 온디맨드 갱신한다(2026-12-08).
export const dynamic = "force-static";

export async function GET() {
  const events = await getAllPublicEvents();
  return new Response(buildEventsRssXml(events, getPublicEnv().NEXT_PUBLIC_SITE_URL), {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  });
}
