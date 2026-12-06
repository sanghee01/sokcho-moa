import { IN_APP_BROWSER_PATTERNS } from "@/lib/analytics/acquisition";

export const GOOGLE_ANALYTICS_ID = "G-QYZT8W8GZH";
const EXCLUDED_ANALYTICS_PATH_PREFIXES = ["/admin"];

export function shouldCollectGoogleAnalytics(vercelEnv: string | undefined) {
  return vercelEnv === "production";
}

export function shouldTrackGoogleAnalyticsPage(pathname: string) {
  return EXCLUDED_ANALYTICS_PATH_PREFIXES.every((prefix) => (
    pathname !== prefix && !pathname.startsWith(`${prefix}/`)
  ));
}

/**
 * GA4 초기화 스크립트(beforeInteractive).
 * gtag('set', { in_app_browser })는 traffic_type 같은 예약 파라미터와 달리 커스텀 이벤트 파라미터(ep.in_app_browser)를
 * /g/collect 요청에 싣지 않는다(2026-12-06 실측 확인). gtag('config', ...)에 함께 넘겨야
 * scroll·click 같은 향상된 측정 이벤트까지 모든 이벤트에 ep.in_app_browser가 붙는다.
 */
export function buildGoogleAnalyticsConfigScript(measurementId = GOOGLE_ANALYTICS_ID) {
  const rules = IN_APP_BROWSER_PATTERNS.map(([name, pattern]) => (
    `[${JSON.stringify(name)}, ${pattern.toString()}]`
  )).join(", ");
  return `(function () {
  var config = { send_page_view: false };
  try {
    var ua = window.navigator && window.navigator.userAgent ? window.navigator.userAgent : "";
    var rules = [${rules}];
    for (var index = 0; index < rules.length; index += 1) {
      if (rules[index][1].test(ua)) {
        config.in_app_browser = rules[index][0];
        break;
      }
    }
  } catch (error) {}
  gtag("js", new Date());
  gtag("config", ${JSON.stringify(measurementId)}, config);
})();`;
}
