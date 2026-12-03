import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { parseReturnPath, RETURN_PATH_COOKIE_NAME, RETURN_PATH_COOKIE_PATH } from "@/features/auth/model/return-path";
import { completeOAuthSignIn, getPostSignInPath } from "@/features/auth/oauth-callback";
import { getPublicEnv } from "@/lib/env";

/**
 * 카카오·구글 로그인을 마치고 돌아오는 주소. 주소의 code를 세션 쿠키로 바꾸고 보던 화면으로 보낸다.
 * 서버 컴포넌트는 쿠키를 쓸 수 없어 이 일은 route handler가 한다. 화면은 없다.
 */
export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  // 쿠키도 브라우저가 보내는 값이라 쓸 때와 같은 검증을 다시 한다.
  const returnPath = parseReturnPath(cookieStore.get(RETURN_PATH_COOKIE_NAME)?.value);
  cookieStore.delete({ name: RETURN_PATH_COOKIE_NAME, path: RETURN_PATH_COOKIE_PATH });

  const result = await completeOAuthSignIn(request.nextUrl.searchParams.get("code"));

  const response = NextResponse.redirect(new URL(getPostSignInPath(result, returnPath), getPublicEnv().NEXT_PUBLIC_SITE_URL));
  // 세션 쿠키가 실린 응답이다. CDN이 저장해 다른 사람에게 주면 그 사람이 이 계정으로 로그인된다.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
