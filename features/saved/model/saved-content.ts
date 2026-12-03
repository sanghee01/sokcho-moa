import { z } from "zod";
import type { Event } from "@/features/events/model/event";
import { deriveEventState } from "@/features/events/model/event-state";

export const SAVED_CONTENT_TYPES = ["place", "event"] as const;
export type SavedContentType = (typeof SAVED_CONTENT_TYPES)[number];

/** 브라우저가 받아 가는 "내 상태"(GET /api/my/saved). 저장 버튼이 채워진 책갈피를 그릴지 정한다. */
export const savedStateSchema = z.object({
  isSignedIn: z.boolean(),
  placeIds: z.array(z.string()),
  eventIds: z.array(z.string()),
});
export type SavedState = z.infer<typeof savedStateSchema>;

export const SIGNED_OUT_SAVED_STATE: SavedState = { isSignedIn: false, placeIds: [], eventIds: [] };

/** 저장 화면(MY)의 주소. 저장·해제 뒤 이 화면이 새 목록을 받게 하는 데도 쓴다. */
export const MY_PATH = "/my";

/**
 * 공개 목록에서 저장한 것만 저장한 순서(나중에 저장한 것이 먼저)로 고른다.
 * 공개 목록에 없는 id(비공개로 바뀐 행사·장소)는 빠진다.
 */
export function selectSavedItems<Item extends { id: string }>(savedIds: readonly string[], items: readonly Item[]) {
  const itemsById = new Map(items.map((item) => [item.id, item]));
  return savedIds.flatMap((id) => itemsById.get(id) ?? []);
}

/** 끝난 행사는 지우지 않고 "지난 행사"로 모은다(2026-12-01 사용자 결정: 다녀온 행사를 다시 찾아볼 수 있게). */
export function splitSavedEvents(events: readonly Event[], now = new Date()) {
  const current: Event[] = [];
  const past: Event[] = [];
  for (const event of events) {
    (deriveEventState(event, now) === "ended" ? past : current).push(event);
  }
  return { current, past };
}
