import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "b0000000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  profileLookup: vi.fn(),
  insert: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSessionSupabaseClient: async () => ({
    auth: { exchangeCodeForSession: mocks.exchangeCodeForSession },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profileLookup }) }), insert: mocks.insert }),
  }),
}));

import { NICKNAME_PATTERN } from "@/features/auth/model/nickname";
import { completeOAuthSignIn, getPostSignInPath } from "@/features/auth/oauth-callback";

const NICKNAME_TAKEN = { code: "23505", message: 'duplicate key value violates unique constraint "profiles_nickname_lower_key"' };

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

  it("처음 로그인한 사람은 세션의 id와 추천 닉네임으로 프로필을 바로 만든다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValue({ error: null });

    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", isNewUser: true });

    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(mocks.insert).toHaveBeenCalledWith({ id: USER_ID, nickname: expect.stringMatching(NICKNAME_PATTERN) });
  });

  it("프로필이 이미 있으면 닉네임을 다시 만들지 않는다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: { id: USER_ID }, error: null });

    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", isNewUser: false });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("추천 닉네임을 다른 사람이 쓰고 있으면(23505) 다른 닉네임으로 다시 저장한다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValueOnce({ error: NICKNAME_TAKEN }).mockResolvedValueOnce({ error: null });

    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", isNewUser: true });
    expect(mocks.insert).toHaveBeenCalledTimes(2);
  });

  it("닉네임 저장이 끝내 실패해도 로그인은 된 것으로 보고, 가입으로 세지 않는다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValue({ error: { code: "42501", message: "permission denied for table profiles" } });

    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", isNewUser: false });
    // 겹친 것이 아닌 오류는 다시 해도 같다.
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });

  it("프로필 조회가 실패하면 닉네임을 만들지 않고 로그인만 마친다", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    mocks.profileLookup.mockResolvedValue({ data: null, error: { message: "db down" } });

    expect(await completeOAuthSignIn("code")).toEqual({ status: "signed-in", isNewUser: false });
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});

describe("로그인 뒤 보낼 곳", () => {
  it("실패하면 로그인 화면에서 다시 시도하게 한다", () => {
    expect(getPostSignInPath({ status: "failed" }, "/events/a")).toBe("/login?error=1&next=%2Fevents%2Fa");
  });

  it("로그인하면 닉네임 화면을 거치지 않고 보던 화면으로 보낸다", () => {
    expect(getPostSignInPath({ status: "signed-in", isNewUser: true }, "/events/a")).toBe("/events/a");
  });
});
