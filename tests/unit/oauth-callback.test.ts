import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "b0000000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  profileLookup: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSessionSupabaseClient: async () => ({
    auth: { exchangeCodeForSession: mocks.exchangeCodeForSession },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profileLookup }) }) }),
  }),
}));

import { completeOAuthSignIn, getPostSignInPath } from "@/features/auth/oauth-callback";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("로그인 code를 세션으로 바꾸기", () => {
  it("code가 없으면 Supabase를 부르지 않고 실패로 본다", async () => {
    expect(await completeOAuthSignIn(null)).toEqual({ status: "failed" });
    expect(mocks.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("교환이 실패하면(만료·재사용·다른 브라우저) 실패로 본다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: null }, error: { message: "invalid flow state" } });
    expect(await completeOAuthSignIn("used-code")).toEqual({ status: "failed" });
  });

  it("프로필 행이 없으면 닉네임을 아직 정하지 않은 사람이다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: null, error: null });
    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", hasNickname: false });
  });

  it("프로필 행이 있으면 닉네임을 정한 사람이다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: { id: USER_ID }, error: null });
    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", hasNickname: true });
  });

  it("프로필 조회가 실패해도 로그인은 된 것으로 보고, 닉네임 화면은 건너뛴다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: null, error: { message: "db down" } });
    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", hasNickname: true });
  });
});

describe("로그인 뒤 보낼 곳", () => {
  it("실패하면 로그인 화면에서 다시 시도하게 한다", () => {
    expect(getPostSignInPath({ status: "failed" }, "/events/a")).toBe("/login?error=1&next=%2Fevents%2Fa");
  });

  it("닉네임이 없으면 닉네임 화면을 먼저 보이고, 보던 화면을 이어서 넘긴다", () => {
    expect(getPostSignInPath({ status: "signed-in", hasNickname: false }, "/events/a")).toBe("/my/nickname?next=%2Fevents%2Fa");
  });

  it("닉네임이 있으면 보던 화면으로 보낸다", () => {
    expect(getPostSignInPath({ status: "signed-in", hasNickname: true }, "/events/a")).toBe("/events/a");
  });
});
