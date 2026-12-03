"use server";

import { revalidatePath } from "next/cache";
import { MY_PATH, type SavedContentType } from "@/features/saved/model/saved-content";
import { setSavedInputSchema } from "@/features/saved/schemas";
import { buttonActionFailed, type ButtonActionResult } from "@/lib/action-state";
import { getVisitorIdentity } from "@/lib/auth/user";
import { createSessionSupabaseClient, type SessionSupabaseClient } from "@/lib/supabase/server";

// Postgres 오류 코드: 이미 있는 행(중복 저장), 없는 장소·행사(외래키).
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

export type SetSavedResult = ButtonActionResult<{ isSaved: boolean; isLoginRequired: boolean }>;

// 쓰기 권한이 칸 단위라 (user_id, 대상 id)만 보낸다. created_at을 함께 보내면 거부된다(42501).
function insertSaved(client: SessionSupabaseClient, contentType: SavedContentType, userId: string, id: string) {
  return contentType === "place"
    ? client.from("saved_places").insert({ user_id: userId, place_id: id })
    : client.from("saved_events").insert({ user_id: userId, event_id: id });
}

function deleteSaved(client: SessionSupabaseClient, contentType: SavedContentType, userId: string, id: string) {
  return contentType === "place"
    ? client.from("saved_places").delete().eq("user_id", userId).eq("place_id", id)
    : client.from("saved_events").delete().eq("user_id", userId).eq("event_id", id);
}

/**
 * 장소·행사 저장과 해제. 순서: 입력 검증 → 로그인 확인 → 쓰기. 권한은 RLS(내 행만)가 검사하므로 세션 client로 쓴다.
 * 로그인하지 않았으면 실패가 아니라 isLoginRequired로 알려, 버튼이 로그인 화면으로 보낸다(쿠키가 만료된 채 누른 경우).
 * 봇 확인·요청 제한은 두지 않는다. 로그인한 사람만 쓰고, 한 사람이 넣을 수 있는 행은 장소 수·행사 수를 넘지 못한다(기본키가 (사용자, 대상)).
 */
export async function setSavedAction(input: unknown): Promise<SetSavedResult> {
  const parsed = setSavedInputSchema.safeParse(input);
  if (!parsed.success) return buttonActionFailed("저장하지 못했어요. 새로 고친 뒤 다시 시도해 주세요.");
  const { contentType, id, shouldSave } = parsed.data;

  const visitor = await getVisitorIdentity();
  if (!visitor) return { error: null, isSaved: false, isLoginRequired: true };

  const client = await createSessionSupabaseClient();
  if (shouldSave) {
    const { error } = await insertSaved(client, contentType, visitor.id, id);
    // 다른 탭에서 이미 저장했으면 중복 오류가 난다. 방문자가 바란 결과(저장됨)와 같으므로 성공으로 본다.
    if (error && error.code !== UNIQUE_VIOLATION) {
      return buttonActionFailed(
        error.code === FOREIGN_KEY_VIOLATION ? "지금은 저장할 수 없는 곳이에요." : "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
        error,
      );
    }
  } else {
    // 지울 행이 없어도(이미 해제함) 오류가 아니다. 방문자가 바란 결과(저장 안 됨)와 같다.
    const { error } = await deleteSaved(client, contentType, visitor.id, id);
    if (error) return buttonActionFailed("저장을 해제하지 못했어요. 잠시 뒤 다시 시도해 주세요.", error);
  }

  // 저장 목록 화면은 요청마다 그리지만, 브라우저가 들고 있는 이전 화면을 버리게 한다.
  revalidatePath(MY_PATH);
  return { error: null, isSaved: shouldSave, isLoginRequired: false };
}
