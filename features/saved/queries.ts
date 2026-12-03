import "server-only";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

export interface SavedIds { placeIds: string[]; eventIds: string[] }

/**
 * 로그인한 방문자가 저장한 장소·행사 id. 나중에 저장한 것이 먼저다.
 * 세션 client라 RLS가 내 행만 읽게 하지만 user_id 조건도 함께 건다. 캐시하지 않는다(사람마다 다른 값).
 */
export async function getSavedIds(userId: string): Promise<SavedIds> {
  const client = await createSessionSupabaseClient();
  const [places, events] = await Promise.all([
    client.from("saved_places").select("place_id").eq("user_id", userId).order("created_at", { ascending: false }),
    client.from("saved_events").select("event_id").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  if (places.error) throw new Error(`Failed to load saved places: ${places.error.message}`);
  if (events.error) throw new Error(`Failed to load saved events: ${events.error.message}`);
  return { placeIds: places.data.map((row) => row.place_id), eventIds: events.data.map((row) => row.event_id) };
}
