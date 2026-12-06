/**
 * 유입 경로 측정(2026-11-17). 공유 링크·카카오톡처럼 출처(referrer)가 안 넘어오는 방문은 GA가 모두 Direct로 묶는다.
 * 그래서 우리가 만드는 링크에는 utm 꼬리표를 붙이고, 앱 안 브라우저는 사용자 에이전트로 알아봐 따로 표시한다.
 * 설계와 GA 관리자 설정은 docs/analytics-events.md의 "유입 경로"에 있다.
 */

// medium을 GA 기본 채널 규칙의 social로 두어 공유 유입이 Unassigned가 아니라 Organic Social로 묶이게 한다.
const SHARE_CAMPAIGN_PARAMS = { utm_source: "share", utm_medium: "social" };

/** 홈 화면에 추가한 앱으로 연 방문. 북마크·주소 입력과 구분하려고 manifest의 start_url에 붙인다. */
export const HOME_SCREEN_START_URL = "/?utm_source=homescreen&utm_medium=app";

const CAMPAIGN_PARAM_PREFIX = "utm_";

/** 공유 버튼이 건네는 주소. 원래 주소의 쿼리·해시는 버리고 공유 꼬리표만 붙인다. */
export function toShareUrl(path: string, origin: string) {
  const url = new URL(path, origin);
  url.search = new URLSearchParams(SHARE_CAMPAIGN_PARAMS).toString();
  url.hash = "";
  return url.toString();
}

/**
 * 주소에서 utm 꼬리표만 뺀 주소. 뺄 것이 없으면 null.
 * GA가 첫 page_view로 꼬리표를 읽은 뒤 주소창을 정리할 때 쓴다. 방문자가 이 주소를 다시 공유해도 꼬리표가 따라가지 않는다.
 */
export function removeCampaignParams(href: string) {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const campaignKeys = [...url.searchParams.keys()].filter((key) => key.startsWith(CAMPAIGN_PARAM_PREFIX));
  if (campaignKeys.length === 0) return null;
  for (const key of campaignKeys) url.searchParams.delete(key);
  return url.toString();
}

export type InAppBrowser = "kakaotalk" | "naver" | "daum" | "instagram" | "facebook" | "line" | "band";

// 앱마다 사용자 에이전트 끝에 붙이는 표시. 인스타그램은 페이스북 표시를 함께 달 때가 있어 먼저 본다.
// GA4 초기화 스크립트(lib/analytics/google-analytics.ts)도 이 표를 원본으로 쓴다.
export const IN_APP_BROWSER_PATTERNS: ReadonlyArray<readonly [InAppBrowser, RegExp]> = [
  ["kakaotalk", /KAKAOTALK/i],
  ["naver", /NAVER\(inapp/i],
  ["daum", /DaumApps/i],
  ["instagram", /Instagram/i],
  ["facebook", /FBAN|FBAV|FB_IAB/],
  ["line", /\bLine\//i],
  ["band", /\bBAND\//i],
];

export function detectInAppBrowser(userAgent: string): InAppBrowser | null {
  return IN_APP_BROWSER_PATTERNS.find(([, pattern]) => pattern.test(userAgent))?.[0] ?? null;
}

/**
 * 지금 브라우저가 앱 안 브라우저인지 돌려준다. 일반 브라우저나 서버에서는 null.
 * gtag('set', { in_app_browser })는 커스텀 이벤트 파라미터를 /g/collect에 싣지 않으므로(2026-12-06),
 * gtag('config', ...)와 각 이벤트 파라미터에 직접 붙일 때 쓴다.
 */
export function getCurrentInAppBrowser(): InAppBrowser | null {
  if (typeof window === "undefined") return null;
  const userAgent = window.navigator?.userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  return detectInAppBrowser(userAgent);
}
