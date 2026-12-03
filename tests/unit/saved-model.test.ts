import { describe, expect, it } from "vitest";
import { hasSessionCookie } from "@/features/auth/model/session-cookie";
import { savedStateSchema, selectSavedItems, splitSavedEvents } from "@/features/saved/model/saved-content";
import { makeEvent, NOW } from "@/tests/unit/support/event-builder";

describe("저장한 순서대로 고르기", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("나중에 저장한 것이 먼저 오도록 저장 id의 순서를 따른다", () => {
    expect(selectSavedItems(["c", "a"], items)).toEqual([{ id: "c" }, { id: "a" }]);
  });

  it("공개 목록에 없는 것(비공개로 바뀐 행사·장소)은 뺀다", () => {
    expect(selectSavedItems(["b", "gone"], items)).toEqual([{ id: "b" }]);
  });
});

describe("저장한 행사를 볼 수 있는 것과 지난 것으로 나누기", () => {
  it("끝난 행사는 지우지 않고 지난 행사로 모은다", () => {
    const ongoing = makeEvent({ slug: "ongoing" });
    const upcoming = makeEvent({ slug: "upcoming", eventStartAt: "2026-08-01T00:00:00.000Z", eventEndAt: "2026-08-02T00:00:00.000Z" });
    const ended = makeEvent({ slug: "ended", eventStartAt: "2026-07-01T00:00:00.000Z", eventEndAt: "2026-07-02T00:00:00.000Z" });

    const result = splitSavedEvents([ended, ongoing, upcoming], NOW);

    expect(result.current.map((event) => event.slug)).toEqual(["ongoing", "upcoming"]);
    expect(result.past.map((event) => event.slug)).toEqual(["ended"]);
  });
});

describe("내 상태 응답", () => {
  it("모양이 다른 응답은 받지 않는다", () => {
    expect(savedStateSchema.safeParse({ isSignedIn: true, placeIds: ["a"], eventIds: [] }).success).toBe(true);
    expect(savedStateSchema.safeParse({ isSignedIn: "yes" }).success).toBe(false);
  });
});

describe("로그인 쿠키가 있는지", () => {
  it.each([
    "sb-127-auth-token=base64-abc",
    "theme=dark; sb-kquuvhmcrdrhtptaxret-auth-token.0=base64-abc; sb-kquuvhmcrdrhtptaxret-auth-token.1=def",
  ])("세션 쿠키가 있으면 내 상태를 물어본다: %s", (cookie) => {
    expect(hasSessionCookie(cookie)).toBe(true);
  });

  // 로그인하지 않은 방문(대부분)에는 요청을 더하지 않는다. code-verifier는 로그인 도중에만 있는 쿠키다.
  it.each(["", "theme=dark", "sb-127-auth-token-code-verifier=abc", "not-sb-127-auth-token=abc"])("세션 쿠키가 없으면 묻지 않는다: %s", (cookie) => {
    expect(hasSessionCookie(cookie)).toBe(false);
  });
});
