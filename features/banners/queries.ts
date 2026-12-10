import "server-only";
import { unstable_cache } from "next/cache";
import { PUBLIC_HOME_BANNERS_CACHE_TAG } from "@/features/banners/cache";
import { mapHomeBannerRow } from "@/features/banners/mappers";
import type { HomeBanner } from "@/features/banners/model/home-banner";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

// 공개 배너를 무기한 캐시하고, 관리자가 배너를 바꿀 때만 온디맨드로 무효화한다(2026-12-08 렌더링 원칙).
const getCachedPublicHomeBanners = unstable_cache(async (): Promise<HomeBanner[]> => {
  const client = createPublicSupabaseClient();
  const { data, error } = await client
    .from("home_banners")
    .select("*")
    .eq("is_published", true)
    .order("published_at", { ascending: false });
  if (error) throw new Error(`홈 배너를 불러오지 못했습니다: ${error.message}`);
  return (data ?? []).map(mapHomeBannerRow);
}, ["published-home-banners"], { revalidate: false, tags: [PUBLIC_HOME_BANNERS_CACHE_TAG] });

/**
 * 공개한 배너, 최근에 공개한 것부터(2026-12-09 사용자 결정).
 * 조회 실패는 행사 조회처럼 던진다(2026-12-09 사용자 결정). 빈 목록으로 넘기면 정적 홈이 "배너 없음"으로 다시 만들어져
 * 다음 관리자 저장 때까지 굳는다. 던지면 다시 만들기가 실패해 이전 홈이 남고, 빌드 때는 빌드가 멈춰 바로 알 수 있다.
 */
export async function getPublicHomeBanners(): Promise<HomeBanner[]> {
  return getCachedPublicHomeBanners();
}
