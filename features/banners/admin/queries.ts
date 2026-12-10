import "server-only";
import { createSessionSupabaseClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

/** 관리자 배너 목록. 공개 배너를 방문자가 보는 순서(최근 공개 순)로 먼저 두고, 비공개는 최근에 만든 것부터 뒤에 둔다. */
export async function getAdminHomeBanners() {
  const client = await createSessionSupabaseClient();
  const { data, error } = await client
    .from("home_banners")
    .select("*")
    .order("is_published", { ascending: false })
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`배너 목록을 불러오지 못했습니다: ${error.message}`);
  return data ?? [];
}

export async function getAdminHomeBanner(id: string) {
  if (!isUuid(id)) return null;
  const client = await createSessionSupabaseClient();
  const { data, error } = await client.from("home_banners").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`배너를 불러오지 못했습니다: ${error.message}`);
  return data;
}
