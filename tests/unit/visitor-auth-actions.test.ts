import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "b0000000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
  getClaims: vi.fn(),
  getUser: vi.fn(),
  isAdmin: vi.fn(),
  deleteUser: vi.fn(),
  hasAdminClient: true,
  unlinkKakaoUser: vi.fn(),
  profileLookup: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  updateFilter: vi.fn(),
  updateResult: vi.fn(),
  cookieSet: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSessionSupabaseClient: async () => ({
    auth: { signInWithOAuth: mocks.signInWithOAuth, signOut: mocks.signOut, getClaims: mocks.getClaims, getUser: mocks.getUser },
    rpc: mocks.isAdmin,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.profileLookup }) }),
      insert: mocks.insert,
      update: (values: unknown) => {
        mocks.update(values);
        return {
          eq: (column: string, value: string) => {
            mocks.updateFilter(column, value);
            return { select: mocks.updateResult };
          },
        };
      },
    }),
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => (mocks.hasAdminClient ? { auth: { admin: { deleteUser: mocks.deleteUser } } } : null),
}));
vi.mock("@/features/auth/kakao-unlink", () => ({ unlinkKakaoUser: mocks.unlinkKakaoUser }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: mocks.cookieSet }) }));
vi.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://sokchomoa.test" }),
  getRuntimeEnv: () => ({ isVercel: false, vercelEnv: undefined, isProduction: false }),
}));

import { saveNicknameAction, signInWithOAuthAction, signOutVisitorAction, withdrawVisitorAction } from "@/features/auth/actions";
import { initialFormActionState } from "@/lib/action-state";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: USER_ID } }, error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.hasAdminClient = true;
  mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID, identities: [{ provider: "google", id: "google-1" }] } }, error: null });
  mocks.isAdmin.mockResolvedValue({ data: false, error: null });
  mocks.deleteUser.mockResolvedValue({ error: null });
  mocks.unlinkKakaoUser.mockResolvedValue(true);
});

describe("카카오·구글 로그인 시작", () => {
  it("Supabase가 준 로그인 주소로 보내고, 돌아올 곳은 우리 사이트의 /auth/callback으로 고정한다", async () => {
    mocks.signInWithOAuth.mockResolvedValue({ data: { url: "https://kauth.kakao.test/authorize" }, error: null });

    await expect(signInWithOAuthAction(form({ provider: "kakao", next: "/events/a" }))).rejects.toMatchObject({
      url: "https://kauth.kakao.test/authorize",
    });

    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: "kakao",
      options: { redirectTo: "https://sokchomoa.test/auth/callback" },
    });
  });

  it("보던 화면은 주소가 아니라 서버만 읽는 쿠키에 적어 둔다", async () => {
    mocks.signInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.google.test/o" }, error: null });

    await expect(signInWithOAuthAction(form({ provider: "google", next: "/places/b" }))).rejects.toBeTruthy();

    expect(mocks.cookieSet).toHaveBeenCalledWith(
      "auth-return-path",
      "/places/b",
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/auth/callback" }),
    );
  });

  it("다른 사이트로 돌려보내려는 next는 홈으로 바꾼다", async () => {
    mocks.signInWithOAuth.mockResolvedValue({ data: { url: "https://kauth.kakao.test/authorize" }, error: null });

    await expect(signInWithOAuthAction(form({ provider: "kakao", next: "https://evil.example" }))).rejects.toBeTruthy();

    expect(mocks.cookieSet).toHaveBeenCalledWith("auth-return-path", "/", expect.anything());
  });

  it("카카오·구글이 아닌 수단은 Supabase를 부르지 않고 로그인 화면으로 돌려보낸다", async () => {
    await expect(signInWithOAuthAction(form({ provider: "github", next: "/events/a" }))).rejects.toMatchObject({
      url: "/login?error=1&next=%2Fevents%2Fa",
    });
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
  });

  it("Supabase가 실패하면 로그인 화면에서 다시 시도하게 한다", async () => {
    mocks.signInWithOAuth.mockResolvedValue({ data: { url: null }, error: { message: "provider is not enabled" } });

    await expect(signInWithOAuthAction(form({ provider: "google", next: "" }))).rejects.toMatchObject({
      url: "/login?error=1",
    });
  });
});

describe("방문자 로그아웃", () => {
  it("세션을 끊고 홈으로 보낸다", async () => {
    await expect(signOutVisitorAction()).rejects.toMatchObject({ url: "/" });
    expect(mocks.signOut).toHaveBeenCalled();
  });
});

describe("닉네임 저장", () => {
  it("로그인하지 않았으면 DB에 쓰지 않는다", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });

    const result = await saveNicknameAction(initialFormActionState, form({ nickname: "속초바다" }));

    expect(result.error).toBeTruthy();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("규칙에 맞지 않으면 칸 오류로 돌려주고 DB에 쓰지 않는다", async () => {
    const result = await saveNicknameAction(initialFormActionState, form({ nickname: "관리자" }));

    expect(result.fieldErrors?.nickname).toBeTruthy();
    expect(mocks.profileLookup).not.toHaveBeenCalled();
  });

  it("처음 정할 때는 세션의 id와 닉네임만 insert하고 보던 화면으로 보낸다", async () => {
    mocks.profileLookup.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValue({ error: null });

    await expect(
      saveNicknameAction(initialFormActionState, form({ nickname: " 속초바다 ", next: "/events/a", id: "someone-else" })),
    ).rejects.toMatchObject({ url: "/events/a" });

    // 권한이 칸 단위라 created_at 같은 다른 칸을 보내면 거부된다(42501). id는 폼이 아니라 세션에서만 얻는다.
    expect(mocks.insert).toHaveBeenCalledWith({ id: USER_ID, nickname: "속초바다" });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("이미 프로필이 있으면 내 행의 닉네임만 update한다(upsert는 권한 오류가 난다)", async () => {
    mocks.profileLookup.mockResolvedValue({ data: { id: USER_ID }, error: null });
    mocks.updateResult.mockResolvedValue({ data: [{ id: USER_ID }], error: null });

    await expect(saveNicknameAction(initialFormActionState, form({ nickname: "새이름" }))).rejects.toMatchObject({ url: "/" });

    expect(mocks.update).toHaveBeenCalledWith({ nickname: "새이름" });
    expect(mocks.updateFilter).toHaveBeenCalledWith("id", USER_ID);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("다른 사람이 쓰는 닉네임이면(23505) 칸 오류로 알려 준다", async () => {
    mocks.profileLookup.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValue({
      error: { code: "23505", message: 'duplicate key value violates unique constraint "profiles_nickname_lower_key"' },
    });

    const result = await saveNicknameAction(initialFormActionState, form({ nickname: "속초바다" }));

    expect(result.fieldErrors?.nickname).toContain("이미");
  });

  it("DB 제약에 걸리면(23514) 칸 오류로 알려 준다", async () => {
    mocks.profileLookup.mockResolvedValue({ data: { id: USER_ID }, error: null });
    mocks.updateResult.mockResolvedValue({ data: null, error: { code: "23514", message: "profiles_nickname_not_reserved" } });

    const result = await saveNicknameAction(initialFormActionState, form({ nickname: "속초바다" }));

    expect(result.fieldErrors?.nickname).toBeTruthy();
  });

  it("update가 0행이면 성공으로 넘기지 않는다(RLS 거부는 오류 없이 0행이다)", async () => {
    mocks.profileLookup.mockResolvedValue({ data: { id: USER_ID }, error: null });
    mocks.updateResult.mockResolvedValue({ data: [], error: null });

    const result = await saveNicknameAction(initialFormActionState, form({ nickname: "속초바다" }));

    expect(result.error).toBeTruthy();
    expect(result.success).toBe(false);
  });

  it("DB 오류 원문은 방문자에게 보이지 않는다", async () => {
    mocks.profileLookup.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValue({ error: { code: "42501", message: "permission denied for table profiles" } });

    const result = await saveNicknameAction(initialFormActionState, form({ nickname: "속초바다" }));

    expect(result.error).toBeTruthy();
    expect(result.error).not.toContain("profiles");
  });
});

describe("탈퇴", () => {
  function withdraw() {
    return withdrawVisitorAction();
  }

  it("세션의 계정을 지우고, 쿠키를 지운 뒤 홈으로 보낸다", async () => {
    await expect(withdraw()).rejects.toMatchObject({ url: "/" });

    expect(mocks.deleteUser).toHaveBeenCalledWith(USER_ID);
    expect(mocks.signOut).toHaveBeenCalled();
    // 구글 계정은 카카오 연결 끊기를 부르지 않는다.
    expect(mocks.unlinkKakaoUser).not.toHaveBeenCalled();
  });

  it("로그인하지 않았으면 아무것도 지우지 않는다", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { message: "no session" } });

    const result = await withdraw();

    expect(result.error).toBeTruthy();
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("관리자 계정은 탈퇴시키지 않는다(admin_users 행이 함께 지워진다)", async () => {
    mocks.isAdmin.mockResolvedValue({ data: true, error: null });

    const result = await withdraw();

    expect(result.error).toContain("관리자");
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("관리자인지 확인하지 못하면 지우지 않는다", async () => {
    mocks.isAdmin.mockResolvedValue({ data: null, error: { message: "db down" } });

    const result = await withdraw();

    expect(result.error).toBeTruthy();
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("카카오 계정은 카카오 연결을 먼저 끊고 지운다", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID, identities: [{ provider: "kakao", id: "4000000001" }] } }, error: null });

    await expect(withdraw()).rejects.toMatchObject({ url: "/" });

    expect(mocks.unlinkKakaoUser).toHaveBeenCalledWith("4000000001");
    expect(mocks.deleteUser).toHaveBeenCalledWith(USER_ID);
  });

  it("카카오 연결을 끊지 못하면 탈퇴를 멈추고 다시 시도하라고 알린다", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID, identities: [{ provider: "kakao", id: "4000000001" }] } }, error: null });
    mocks.unlinkKakaoUser.mockResolvedValue(false);

    const result = await withdraw();

    expect(result.error).toContain("카카오");
    expect(mocks.deleteUser).not.toHaveBeenCalled();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("서버 비밀값이 없어 지울 수 없으면 카카오 연결도 끊지 않는다", async () => {
    mocks.hasAdminClient = false;
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID, identities: [{ provider: "kakao", id: "4000000001" }] } }, error: null });

    const result = await withdraw();

    expect(result.error).toBeTruthy();
    expect(mocks.unlinkKakaoUser).not.toHaveBeenCalled();
  });

  it("삭제가 실패하면 로그인 상태로 두고, 오류 원문은 보이지 않는다", async () => {
    mocks.deleteUser.mockResolvedValue({ error: { message: "Database error deleting user" } });

    const result = await withdraw();

    expect(result.error).toBeTruthy();
    expect(result.error).not.toContain("Database");
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
