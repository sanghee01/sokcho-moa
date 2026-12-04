import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { OAUTH_PROVIDER_COOKIE_NAME } from "@/features/auth/model/oauth-provider";
import { parseReturnPath, RETURN_PATH_COOKIE_NAME, RETURN_PATH_COOKIE_PATH } from "@/features/auth/model/return-path";
import { completeOAuthSignIn, getPostSignInPath } from "@/features/auth/oauth-callback";
import { oauthProviderSchema } from "@/features/auth/schemas";
import { AUTH_ANALYTICS_COOKIE_MAX_AGE_SECONDS, AUTH_ANALYTICS_COOKIE_NAME, formatAuthAnalyticsEvent } from "@/lib/analytics/auth-event";
import { getPublicEnv, getRuntimeEnv } from "@/lib/env";

// Supabase가 정해 둔 오류 코드 모양(영문 소문자·숫자·밑줄). 주소의 값이라 누구나 바꿔 보낼 수 있어, 이 모양이 아니면 로그에 그대로 쓰지 않는다.
const ERROR_CODE_PATTERN = /^[a-z0-9_]{1,64}$/;

/**
 * 카카오·구글 로그인을 마치고 돌아오는 주소. 주소의 code를 세션 쿠키로 바꾸고 보던 화면으로 보낸다.
 * 서버 컴포넌트는 쿠키를 쓸 수 없어 이 일은 route handler가 한다. 화면은 없다.
 */
export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  // 쿠키도 브라우저가 보내는 값이라 쓸 때와 같은 검증을 다시 한다.
  const returnPath = parseReturnPath(cookieStore.get(RETURN_PATH_COOKIE_NAME)?.value);
  cookieStore.delete({ name: RETURN_PATH_COOKIE_NAME, path: RETURN_PATH_COOKIE_PATH });
  const provider = oauthProviderSchema.safeParse(cookieStore.get(OAUTH_PROVIDER_COOKIE_NAME)?.value);
  cookieStore.delete({ name: OAUTH_PROVIDER_COOKIE_NAME, path: RETURN_PATH_COOKIE_PATH });

  const { searchParams } = request.nextUrl;
  // 동의 화면에서 취소했거나 Supabase가 로그인을 거부하면 code 없이 오류만 붙어 온다. 화면 안내는 같지만(다시 시도),
  // 이메일 미인증처럼 다시 해도 실패하는 경우를 운영자가 알 수 있게 코드만 남긴다. 설명(error_description)에는 이메일이 들어갈 수 있어 남기지 않는다(2026-12-04 리뷰).
  const errorCode = searchParams.get("error_code") ?? searchParams.get("error");
  if (errorCode !== null) {
    console.error("OAuth callback returned an error", ERROR_CODE_PATTERN.test(errorCode) ? errorCode : "unrecognized");
  }

  const result = await completeOAuthSignIn(searchParams.get("code"));

  const response = NextResponse.redirect(new URL(getPostSignInPath(result, returnPath), getPublicEnv().NEXT_PUBLIC_SITE_URL));
  // 세션 쿠키가 실린 응답이다. CDN이 저장해 다른 사람에게 주면 그 사람이 이 계정으로 로그인된다.
  response.headers.set("Cache-Control", "private, no-store");
  // 도착한 화면의 GA가 로그인·가입을 셀 수 있게 표시만 남긴다(lib/analytics/auth-event.ts). 수단을 모르면 세지 않는다.
  if (result.status === "signed-in" && provider.success) {
    response.cookies.set(AUTH_ANALYTICS_COOKIE_NAME, formatAuthAnalyticsEvent(result.isNewUser ? "sign_up" : "login", provider.data), {
      sameSite: "lax",
      secure: getRuntimeEnv().isProduction,
      path: "/",
      maxAge: AUTH_ANALYTICS_COOKIE_MAX_AGE_SECONDS,
    });
  }
  return response;
}
