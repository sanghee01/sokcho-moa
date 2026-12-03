// 로그인·닉네임 저장 뒤 돌아갈 주소. 주소(?next=)와 폼으로 들어오는 값이라 방문자가 마음대로 바꿀 수 있다.
// 검증하지 않으면 "속초모아 로그인" 링크로 다른 사이트에 보내는 데 쓰인다(open redirect).

const DEFAULT_RETURN_PATH = "/";
const RETURN_PATH_MAX_LENGTH = 2000;
// 주소를 해석할 때만 쓰는 가짜 사이트. 해석한 뒤에도 이 사이트에 머무는지로 "사이트 안 경로"를 판단한다.
const PARSE_BASE_URL = "https://return-path.invalid";
// 로그인 화면·callback으로 돌려보내면 로그인한 사람이 로그인 화면을 다시 보거나 빙빙 돈다.
const LOGIN_PATH_PATTERN = /^\/(?:login|auth|admin\/login)(?:\/|$)/;

function hasControlCharacter(value: string) {
  return Array.from(value).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127);
}

/** 사이트 안 경로면 그대로, 아니면 홈("/")을 돌려준다. */
export function parseReturnPath(value: string | null | undefined) {
  if (!value || value.length > RETURN_PATH_MAX_LENGTH) return DEFAULT_RETURN_PATH;
  // "//evil.example"과 "/\evil.example"은 브라우저가 다른 사이트로 읽는다.
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || hasControlCharacter(value)) return DEFAULT_RETURN_PATH;

  let url: URL;
  try {
    url = new URL(value, PARSE_BASE_URL);
  } catch {
    return DEFAULT_RETURN_PATH;
  }
  if (url.origin !== PARSE_BASE_URL || LOGIN_PATH_PATTERN.test(url.pathname)) return DEFAULT_RETURN_PATH;
  return value;
}

/** 돌아갈 주소를 붙인 링크. 홈으로 돌아가는 경우에는 붙이지 않는다. */
export function withReturnPath(path: string, returnPath: string, extraParams: Record<string, string> = {}) {
  const params = new URLSearchParams(extraParams);
  if (returnPath !== DEFAULT_RETURN_PATH) params.set("next", returnPath);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function loginPath(returnPath: string) {
  return withReturnPath("/login", returnPath);
}

/** 로그인이 끝나지 않았을 때 다시 시도하게 보내는 주소 */
export function loginErrorPath(returnPath: string) {
  return withReturnPath("/login", returnPath, { error: "1" });
}

export function nicknamePath(returnPath: string) {
  return withReturnPath("/my/nickname", returnPath);
}

/** 보던 화면을 로그인 왕복 동안 적어 두는 쿠키. 주소에 붙이지 않는 이유는 features/auth/actions.ts의 signInWithOAuthAction에 있다. */
export const RETURN_PATH_COOKIE_NAME = "auth-return-path";
/** callback에서만 읽으므로 그 경로 요청에만 실리게 한다. */
export const RETURN_PATH_COOKIE_PATH = "/auth/callback";
/** 카카오·구글 화면에서 머무는 시간. Supabase의 code 유효 시간(5분)보다 넉넉히 둔다. */
export const RETURN_PATH_COOKIE_MAX_AGE_SECONDS = 600;
