import type { AnalyticsEvent, AnalyticsProperties } from "@/lib/analytics/events";
import { INTERNAL_TRAFFIC_STORAGE_KEY } from "@/lib/analytics/internal-traffic";

/**
 * Microsoft Clarity(화면 녹화·heatmap, 2026-11-30 도입). GA4는 "몇 명이 눌렀나"를 세고, Clarity는 "어디까지 내리고 무엇을 눌렀나"를 본다.
 * 하루 방문자가 10~25명이라 비율보다 실제 행동을 보려고 넣었다. 보는 법은 docs/clarity.md에 있다.
 * npm 패키지(@microsoft/clarity)는 같은 스크립트를 넣어 주는 얇은 포장이라 쓰지 않고, 공식 스니펫을 next/script로 넣는다.
 */
export const CLARITY_TAG_URL_PREFIX = "https://www.clarity.ms/tag/";

/** 녹화하지 않는 화면. 관리자·로그인은 운영자만 쓰고, 검색은 주소(?q=)에 검색어 원문이 남는다(GA에는 가려서 보낸다). */
const CLARITY_STOP_PATH_PREFIXES = ["/admin", "/auth"];
const CLARITY_PAUSE_PATH_PREFIXES = ["/search"];

export type ClarityPathMode = "record" | "pause" | "stop";

function matchesPathPrefix(pathname: string, prefixes: readonly string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * 화면별 녹화 방법. stop은 그 탭에서 다시 켜지 않고(운영자 화면), pause는 화면을 떠나면 resume으로 이어 간다.
 */
export function getClarityPathMode(pathname: string): ClarityPathMode {
  if (matchesPathPrefix(pathname, CLARITY_STOP_PATH_PREFIXES)) return "stop";
  if (matchesPathPrefix(pathname, CLARITY_PAUSE_PATH_PREFIXES)) return "pause";
  return "record";
}

/** 운영 배포에서 ID가 있을 때만 켠다. 로컬·preview·E2E 방문은 녹화하지 않는다. */
export function shouldCollectClarity(vercelEnv: string | undefined, projectId: string | null) {
  return vercelEnv === "production" && projectId !== null;
}

export type ClarityLandingType =
  | "home"
  | "event_list"
  | "event_detail"
  | "place_list"
  | "place_detail"
  | "map"
  | "notice"
  | "search"
  | "other";

/**
 * 첫 화면 종류. Clarity 필터의 custom tag로 "행사 상세로 들어온 세션"만 골라 본다.
 * 주소 그대로가 아니라 몇 가지 값으로 묶어야 필터 목록이 짧다(행사·장소 slug는 Clarity의 URL 필터로 본다).
 */
export function getClarityLandingType(pathname: string): ClarityLandingType {
  if (pathname === "/") return "home";
  if (matchesPathPrefix(pathname, ["/topics", "/months", "/calendar"])) return "event_list";
  if (pathname.startsWith("/events/")) return "event_detail";
  if (pathname === "/places" || pathname.startsWith("/places/category/")) return "place_list";
  if (pathname.startsWith("/places/")) return "place_detail";
  if (matchesPathPrefix(pathname, ["/map"])) return "map";
  if (matchesPathPrefix(pathname, ["/notices"])) return "notice";
  if (matchesPathPrefix(pathname, ["/search"])) return "search";
  return "other";
}

/**
 * 첫 화면에서 실행하는 불러오기 스크립트. 공식 스니펫 앞에 두 가지를 확인한다.
 * - 운영자 기기(관리자 화면에 들어간 적 있는 기기, lib/analytics/internal-traffic.ts)는 불러오지 않는다.
 *   GA는 표시만 붙이고 필터로 빼지만, Clarity는 하루 방문이 적어 운영자 녹화가 섞이면 볼 녹화를 찾기 어렵다.
 * - 첫 화면이 녹화하지 않는 화면이면 불러오지 않는다. 화면 이동 뒤의 처리는 components/analytics/clarity-runtime.tsx가 한다.
 */
export function buildClarityLoaderScript(projectId: string) {
  const blockedPrefixes = [...CLARITY_STOP_PATH_PREFIXES, ...CLARITY_PAUSE_PATH_PREFIXES];
  return `(function () {
  try {
    if (window.localStorage.getItem(${JSON.stringify(INTERNAL_TRAFFIC_STORAGE_KEY)}) === "1") return;
  } catch (error) {}
  var pathname = window.location.pathname;
  var blocked = ${JSON.stringify(blockedPrefixes)};
  for (var index = 0; index < blocked.length; index += 1) {
    if (pathname === blocked[index] || pathname.indexOf(blocked[index] + "/") === 0) return;
  }
  (function (c, l, a, r, i, t, y) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
    t = l.createElement(r); t.async = 1; t.src = ${JSON.stringify(CLARITY_TAG_URL_PREFIX)} + i;
    y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
  })(window, document, "clarity", "script", ${JSON.stringify(projectId)});
})();`;
}

/** 이 사이트가 쓰는 Clarity 명령. identify(사용자 식별)는 개인정보를 줄이려고 쓰지 않는다. */
interface ClarityCommand {
  (command: "set", key: ClarityTagKey, value: string): void;
  (command: "event", name: string): void;
  (command: "pause" | "resume" | "stop"): void;
  q?: unknown[][];
}

declare global {
  interface Window {
    clarity?: ClarityCommand;
  }
}

/** 저카디널리티 값만 태그로 쓴다. 값이 많아지면 Clarity 필터에서 고르기 어렵다. */
export type ClarityTagKey = "landing_type" | "in_app_browser";

/**
 * 스니펫이 아직 실행되지 않았어도 명령을 대기열에 쌓는다. next/script의 afterInteractive가 이 컴포넌트의 effect보다 늦게 돌 수 있다.
 * 스니펫은 이미 있는 window.clarity를 그대로 쓰고, Clarity가 불러와지면 대기열을 차례로 실행한다.
 */
export function ensureClarityQueue() {
  if (window.clarity) return;
  // 공식 스니펫의 대기열과 같은 모양(호출 인자를 q에 쌓음)이다.
  const queue = ((...args: unknown[]) => {
    (queue.q ??= []).push(args);
  }) as ClarityCommand;
  window.clarity = queue;
}

export function setClarityTag(key: ClarityTagKey, value: string) {
  window.clarity?.("set", key, value);
}

/** 화면에 맞춰 녹화를 멈추거나 잇는다. Clarity를 켜지 않은 환경에서는 아무것도 하지 않는다. */
export function applyClarityPathMode(mode: ClarityPathMode) {
  if (mode === "stop") window.clarity?.("stop");
  else if (mode === "pause") window.clarity?.("pause");
  else window.clarity?.("resume");
}

/**
 * Clarity로도 보내는 GA 이벤트(2026-12-02). Clarity 녹화 필터의 "사용자 지정 이벤트"로 "원문을 누른 세션"처럼 골라 보려고 쓴다.
 * - 주요 이벤트 다섯 개(계획 행동): 누른 세션과 안 누른 세션의 녹화를 나눠 본다
 * - 포스터·공지 띠·지도 장소: docs/clarity.md의 질문(포스터를 보나, 공지 띠를 닫나, 지도에서 막히나)에 쓴다
 * - select_content: 어디서 골랐는지(content_source)를 이름에 붙인다. 관련 행사·비슷한 장소로 이어 갔는지를 본다
 * - 계정(2026-12-03 사용자 결정): 저장을 누른 세션, 로그인 요구에서 떠난 세션, 가입한 세션의 녹화를 고른다. 해제·로그인은 GA 숫자로 충분해 보내지 않는다
 * Clarity 이벤트는 이름만 받으므로 slug 같은 값은 보내지 않는다. 조회·검색 이벤트는 URL 필터로 충분해 보내지 않는다.
 */
const CLARITY_FORWARDED_EVENTS = new Set<AnalyticsEvent>([
  "application_link_clicked",
  "source_link_clicked",
  "place_link_clicked",
  "map_link_clicked",
  "share",
  "poster_viewed",
  "notice_banner_clicked",
  "notice_banner_dismissed",
  "map_place_selected",
  "select_content",
  "login_required",
  "content_saved",
  "sign_up",
]);

/** GA 이벤트 이름을 Clarity 이벤트 이름으로. 보내지 않는 이벤트면 null. */
export function getClarityEventName(name: AnalyticsEvent, properties: AnalyticsProperties) {
  if (!CLARITY_FORWARDED_EVENTS.has(name)) return null;
  if (name === "select_content" && typeof properties.content_source === "string") {
    return `select_content_${properties.content_source}`;
  }
  return name;
}

export function trackClarityEvent(name: AnalyticsEvent, properties: AnalyticsProperties) {
  const clarityName = getClarityEventName(name, properties);
  if (clarityName !== null) window.clarity?.("event", clarityName);
}

/**
 * 검색 화면으로 가기 직전에 녹화를 멈춘다. 주소가 /search?q=로 바뀌는 순간 Clarity가 새 주소를 기록하므로,
 * 화면이 바뀐 뒤(effect)에 멈추면 검색어가 담긴 주소가 먼저 나갈 수 있다.
 */
export function pauseClarityBeforeSearch() {
  window.clarity?.("pause");
}
