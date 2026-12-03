import "server-only";
import { suggestNickname } from "@/features/auth/model/nickname";
import { loginErrorPath } from "@/features/auth/model/return-path";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

// isNewUser: 이번 로그인에서 프로필을 새로 만들었다(가입). GA의 sign_up과 login을 가른다.
export type OAuthSignInResult = { status: "failed" } | { status: "signed-in"; isNewUser: boolean };

// 추천 닉네임은 조합이 43만 가지라 겹칠 일이 드물다. 그래도 겹치면 가입이 닉네임 없이 끝나지 않게 몇 번 더 뽑는다.
const NICKNAME_ATTEMPT_COUNT = 3;
const UNIQUE_VIOLATION_CODE = "23505";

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
  const userId = data.user.id;

  // 프로필 행이 없으면 처음 로그인한 사람이다. 닉네임 화면을 거치지 않고 추천 닉네임으로 바로 만든다(2026-12-03 사용자 결정).
  // 전에는 닉네임 화면에서 "시작하기"를 눌러야 저장돼, 그 화면을 벗어나면 닉네임 없이 남았다. 바꾸는 곳은 /my/nickname이다.
  // DB trigger가 아니라 여기서 만드는 이유: trigger가 실패하면 가입 자체가 막히지만, 여기서는 실패해도 로그인은 끝난다.
  const { data: profile, error: profileError } = await client.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (profileError) {
    // 로그인은 이미 됐다. 있는지 모르는 채로 만들지 않는다. 없었다면 MY 화면이 닉네임을 정하라고 안내한다.
    console.error("Profile lookup after sign-in failed", profileError.message);
    return { status: "signed-in", isNewUser: false };
  }
  if (profile !== null) return { status: "signed-in", isNewUser: false };

  for (let attempt = 0; attempt < NICKNAME_ATTEMPT_COUNT; attempt += 1) {
    // 권한이 칸 단위라 id와 nickname만 보낸다. id는 방금 만든 세션에서만 얻는다.
    const { error: insertError } = await client.from("profiles").insert({ id: userId, nickname: suggestNickname() });
    if (!insertError) return { status: "signed-in", isNewUser: true };
    // 닉네임이 겹친 경우만 다시 뽑는다. 같은 사람의 행이 이미 생긴 경우(pkey)와 다른 오류는 다시 해도 같다.
    const isNicknameTaken = insertError.code === UNIQUE_VIOLATION_CODE && !insertError.message.includes("profiles_pkey");
    if (!isNicknameTaken) {
      console.error("Profile creation after sign-in failed", insertError.message);
      break;
    }
  }
  return { status: "signed-in", isNewUser: false };
}

export function getPostSignInPath(result: OAuthSignInResult, returnPath: string) {
  return result.status === "failed" ? loginErrorPath(returnPath) : returnPath;
}
