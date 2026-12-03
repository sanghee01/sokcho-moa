import "server-only";
import { loginErrorPath, nicknamePath } from "@/features/auth/model/return-path";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

export type OAuthSignInResult = { status: "failed" } | { status: "signed-in"; hasNickname: boolean };

/**
 * 카카오·구글에서 돌아올 때 주소에 실려 온 code를 세션(쿠키)으로 바꾼다. app/auth/callback/route.ts가 부른다.
 * code는 5분 안에, 로그인을 시작한 브라우저에서, 한 번만 쓸 수 있다(PKCE). 그래서 실패는 흔한 일이고 다시 시도하게 한다.
 */
export async function completeOAuthSignIn(code: string | null): Promise<OAuthSignInResult> {
  if (!code) return { status: "failed" };

  const client = await createSessionSupabaseClient();
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    if (error) console.error("OAuth code exchange failed", error.message);
    return { status: "failed" };
  }

  // 프로필 행이 없으면 닉네임을 아직 정하지 않은 사람이다(행은 닉네임 화면의 action이 만든다).
  const { data: profile, error: profileError } = await client.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  if (profileError) {
    // 로그인은 이미 됐다. 조회가 안 됐다고 닉네임이 있는 사람에게 닉네임 화면을 다시 보이지 않는다.
    console.error("Profile lookup after sign-in failed", profileError.message);
    return { status: "signed-in", hasNickname: true };
  }
  return { status: "signed-in", hasNickname: profile !== null };
}

export function getPostSignInPath(result: OAuthSignInResult, returnPath: string) {
  if (result.status === "failed") return loginErrorPath(returnPath);
  return result.hasNickname ? returnPath : nicknamePath(returnPath);
}
