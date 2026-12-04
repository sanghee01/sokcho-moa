import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 실제 카카오·구글 왕복은 로컬에서 갈 수 없어 E2E가 이 route를 지나지 않는다(2026-12-04 리뷰). 세션 쿠키를 만드는 곳이라 route를 직접 부른다.

const mocks = vi.hoisted(() => ({
  cookieValues: new Map<string, string>(),
  cookieDelete: vi.fn(),
  completeOAuthSignIn: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (mocks.cookieValues.has(name) ? { name, value: mocks.cookieValues.get(name) } : undefined),
    delete: mocks.cookieDelete,
  }),
}));
vi.mock("@/features/auth/oauth-callback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/auth/oauth-callback")>()),
  completeOAuthSignIn: mocks.completeOAuthSignIn,
}));
vi.mock("@/lib/supabase/server", () => ({ createSessionSupabaseClient: vi.fn() }));
vi.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://sokchomoa.test" }),
  getRuntimeEnv: () => ({ isVercel: false, vercelEnv: undefined, isProduction: true }),
}));

import { GET } from "@/app/auth/callback/route";

function callback(query: string) {
  return GET(new NextRequest(`https://sokchomoa.test/auth/callback${query}`));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cookieValues.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.completeOAuthSignIn.mockResolvedValue({ status: "signed-in", isNewUser: false });
});

describe("/auth/callback", () => {
  it("로그인을 마치면 기억해 둔 화면으로 보내고, 세션 쿠키가 실린 응답을 캐시하지 않게 한다", async () => {
    mocks.cookieValues.set("auth-return-path", "/places/seorak-waterpia");
    const response = await callback("?code=abc");

    expect(mocks.completeOAuthSignIn).toHaveBeenCalledWith("abc");
    expect(response.headers.get("location")).toBe("https://sokchomoa.test/places/seorak-waterpia");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("쿠키에 다른 사이트 주소가 들어 있어도 홈으로 보낸다", async () => {
    mocks.cookieValues.set("auth-return-path", "https://evil.example/steal");
    const response = await callback("?code=abc");

    expect(response.headers.get("location")).toBe("https://sokchomoa.test/");
  });

  it("한 번 쓴 쿠키 둘(보던 화면, 로그인 수단)을 지운다", async () => {
    await callback("?code=abc");

    expect(mocks.cookieDelete.mock.calls.map(([options]) => options.name).sort()).toEqual(["auth-provider", "auth-return-path"]);
  });

  it("가입이면 sign_up, 다시 온 사람이면 login 표시를 남긴다", async () => {
    mocks.cookieValues.set("auth-provider", "kakao");
    mocks.completeOAuthSignIn.mockResolvedValueOnce({ status: "signed-in", isNewUser: true });
    expect((await callback("?code=abc")).cookies.get("auth-event")?.value).toBe("sign_up.kakao");

    expect((await callback("?code=abc")).cookies.get("auth-event")?.value).toBe("login.kakao");
  });

  it("로그인 수단을 모르거나 로그인에 실패하면 표시를 남기지 않는다", async () => {
    expect((await callback("?code=abc")).cookies.get("auth-event")).toBeUndefined();

    mocks.cookieValues.set("auth-provider", "kakao");
    mocks.completeOAuthSignIn.mockResolvedValueOnce({ status: "failed" });
    const response = await callback("?code=abc");
    expect(response.cookies.get("auth-event")).toBeUndefined();
    expect(response.headers.get("location")).toBe("https://sokchomoa.test/login?error=1");
  });

  it("카카오·구글·Supabase가 오류를 붙여 돌려보내면 다시 시도하게 하고, 원인 코드를 서버 로그에 남긴다", async () => {
    mocks.completeOAuthSignIn.mockResolvedValueOnce({ status: "failed" });
    const response = await callback("?error=access_denied&error_code=provider_email_needs_verification&error_description=Unverified+email+a%40b.test");

    expect(response.headers.get("location")).toBe("https://sokchomoa.test/login?error=1");
    expect(console.error).toHaveBeenCalledWith("OAuth callback returned an error", "provider_email_needs_verification");
  });

  it("오류 코드 자리에 온 긴 글이나 이상한 글자는 그대로 남기지 않는다", async () => {
    mocks.completeOAuthSignIn.mockResolvedValueOnce({ status: "failed" });
    await callback("?error_code=a%40b.test%0Afake+log+line");

    expect(console.error).toHaveBeenCalledWith("OAuth callback returned an error", "unrecognized");
  });
});
