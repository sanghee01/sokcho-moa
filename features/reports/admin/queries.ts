import "server-only";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

export async function getAdminEventReports() {
  const client = await createSessionSupabaseClient();
  const { data, error } = await client
    .from("event_reports")
    .select("id, title, body, source_url, review_status, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`제보 목록을 불러오지 못했습니다: ${error.message}`);
  return data ?? [];
}

/** 관리자 메뉴의 "제보" 옆 검토 대기 수. 셀 수 없으면 메뉴는 숫자 없이 그리도록 null을 돌려준다(모든 관리자 화면 위에 있어 화면 전체를 막지 않는다). */
export async function getPendingEventReportCount() {
  const client = await createSessionSupabaseClient();
  const { count, error } = await client
    .from("event_reports")
    .select("id", { count: "exact", head: true })
    .eq("review_status", "pending");
  if (error) {
    console.error("Pending event report count failed", error.message);
    return null;
  }
  return count ?? 0;
}
