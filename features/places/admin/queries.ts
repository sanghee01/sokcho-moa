import "server-only";
import { createSessionSupabaseClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export async function getAdminPlaces() {
  const client = await createSessionSupabaseClient();
  const { data, error } = await client.from("places").select("*").order("name");
  if (error) throw new Error(`장소 목록을 불러오지 못했습니다: ${error.message}`);
  return data ?? [];
}

export async function getAdminPlace(id: string) {
  if (!isUuid(id)) return null;
  const client = await createSessionSupabaseClient();
  const { data, error } = await client.from("places").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`장소를 불러오지 못했습니다: ${error.message}`);
  return data;
}

/** "홈 노출"을 켠 장소 수. 수정 화면이 4곳이 찼는지 보고 버튼을 막는 데 쓴다(2026-12-10). */
export async function getAdminHomeFeaturedPlaceCount() {
  const client = await createSessionSupabaseClient();
  const { count, error } = await client.from("places").select("id", { count: "exact", head: true }).eq("home_featured", true);
  if (error) throw new Error(`홈 노출 장소 수를 불러오지 못했습니다: ${error.message}`);
  return count ?? 0;
}
