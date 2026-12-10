import "server-only";
import { unstable_cache } from "next/cache";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { PUBLIC_EVENTS_CACHE_TAG } from "@/features/events/cache";
import { mapPublicEventRow } from "@/features/events/mappers";
import type { Event } from "@/features/events/model/event";

/**
 * 캐시 없이 공개 행사 전체를 읽는다. 공개 조건(공개·데모 아님, mapPublicEventRow가 빼는 행)의 원본이다.
 * 행사 저장 시 무효화되면 안 되는 블로그 글(배포 때만 만드는 완전 정적)이 빌드 때 직접 부른다(2026-12-09). 그 밖에는 getAllPublicEvents를 쓴다.
 */
export async function fetchPublicEvents(): Promise<Event[]> {
  const client = createPublicSupabaseClient();
  const { data, error } = await client
    .from("events")
    .select("*, event_occurrences(id, starts_at, ends_at)")
    .eq("review_status", "published")
    .eq("is_demo", false)
    .order("event_start_at", { ascending: true });
  if (error) throw new Error(`공개 행사 데이터를 불러오지 못했습니다: ${error.message}`);
  return (data ?? []).flatMap((row) => mapPublicEventRow(row) ?? []);
}

/**
 * 공개 행사 전체를 한 번에 불러와 무기한 캐시하고, 관리자가 행사를 바꿀 때만 온디맨드로 무효화한다(2026-12-08).
 * 시간 기반 5분 재검증은 크롤러 트래픽에서 ISR Write·Fluid CPU 무료 한도를 초과시켜 제거했다.
 * 행사 수가 적어 조건별로 캐시를 나누면 적중률만 떨어진다. 필터·정렬은 메모리·클라이언트에서 한다.
 */
const getCachedPublicEvents = unstable_cache(fetchPublicEvents, ["published-events"], { revalidate: false, tags: [PUBLIC_EVENTS_CACHE_TAG] });

export async function getAllPublicEvents(): Promise<Event[]> {
  return getCachedPublicEvents();
}

export async function getPublicEventBySlug(slug: string): Promise<Event | null> {
  return (await getAllPublicEvents()).find((event) => event.slug === slug) ?? null;
}
