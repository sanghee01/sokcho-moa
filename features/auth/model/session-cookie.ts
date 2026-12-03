// Supabase 세션 쿠키 이름은 "sb-<프로젝트>-auth-token"이고, 길면 ".0", ".1"로 나뉜다(@supabase/ssr).
// 로그인 도중에만 있는 "…-auth-token-code-verifier"는 세션이 아니라서 세지 않는다.
const SESSION_COOKIE_PATTERN = /(?:^|;\s*)sb-[^=;\s]+-auth-token(?:\.\d+)?=/;

/**
 * 브라우저에 로그인 쿠키가 있는지. 권한 판단이 아니라 "내 상태를 물어볼지"만 정한다(권한은 서버의 getClaims와 RLS가 본다).
 * 방문자 대부분은 로그인하지 않았으므로, 쿠키가 없으면 공개 페이지에서 개인 상태 요청을 보내지 않는다(docs/architecture.md 캐시 경계).
 */
export function hasSessionCookie(cookieHeader: string) {
  return SESSION_COOKIE_PATTERN.test(cookieHeader);
}
