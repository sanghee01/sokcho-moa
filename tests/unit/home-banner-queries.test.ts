import { describe, expect, it, vi } from "vitest";

// 배너 조회가 실패하면 오류를 던진다(2026-12-09 사용자 결정). 빈 목록으로 넘기면 정적 홈이 "배너 없음"으로 다시 만들어져
// 다음 관리자 저장 때까지 굳는다. 던지면 다시 만들기가 실패하고 이전 홈이 그대로 남는다(빌드 때는 행사 조회처럼 빌드가 멈춘다).
const mocks = vi.hoisted(() => ({ createPublicSupabaseClient: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: () => unknown) => fn }));
vi.mock("@/lib/supabase/public", () => ({ createPublicSupabaseClient: mocks.createPublicSupabaseClient }));

import { getPublicHomeBanners } from "@/features/banners/queries";

function clientReturning(result: { data: unknown; error: { message: string } | null }) {
  return {
    from: () => ({ select: () => ({ eq: () => ({ order: async () => result }) }) }),
  };
}

describe("getPublicHomeBanners", () => {
  it("조회에 실패하면 빈 목록 대신 오류를 던진다", async () => {
    mocks.createPublicSupabaseClient.mockReturnValue(clientReturning({ data: null, error: { message: "connection refused" } }));
    await expect(getPublicHomeBanners()).rejects.toThrow("홈 배너를 불러오지 못했습니다");
  });

  it("공개한 배너가 없으면 빈 목록을 돌려준다", async () => {
    mocks.createPublicSupabaseClient.mockReturnValue(clientReturning({ data: [], error: null }));
    await expect(getPublicHomeBanners()).resolves.toEqual([]);
  });
});
