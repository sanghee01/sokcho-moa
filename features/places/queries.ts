import "server-only";
import { unstable_cache } from "next/cache";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { PUBLIC_PLACES_CACHE_TAG } from "@/features/places/cache";
import { mapPlaceRow } from "@/features/places/mappers";
import type { Place } from "@/features/places/model/place";

/**
 * 캐시 없이 공개 장소 전체를 읽는다. 장소 저장 시 무효화되면 안 되는 블로그 글(배포 때만 만드는 완전 정적)이 빌드 때 직접 부른다(2026-12-09).
 * 그 밖에는 getPublicPlaces를 쓴다.
 */
export async function fetchPublicPlaces(): Promise<Place[]> {
  const client = createPublicSupabaseClient();
  const { data, error } = await client.from("places").select("*").eq("is_published", true).order("name");
  if (error) throw new Error(`장소 데이터를 불러오지 못했습니다: ${error.message}`);
  return (data ?? []).map(mapPlaceRow);
}

// 공개 장소 전체를 무기한 캐시하고, 관리자가 장소를 바꿀 때만 온디맨드로 무효화한다(2026-12-08).
const getCachedPublicPlaces = unstable_cache(fetchPublicPlaces, ["published-places"], { revalidate: false, tags: [PUBLIC_PLACES_CACHE_TAG] });

export async function getPublicPlaces(): Promise<Place[]> {
  return getCachedPublicPlaces();
}
