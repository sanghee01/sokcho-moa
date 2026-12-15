const EVENT_ID_QUERY_KEYS = [
  "fstvlcntntsid",
  "eventseq",
  "articleseq",
  "contentseq",
  "pseq",
  "eduno",
  "idx",
  "ntt_id",
  "destid",
  "wr_id",
];
const OFFICIAL_IMAGE_PATTERN = /\.(?:avif|gif|jpe?g|png|webp)$/i;
const RAW_AUTHORITY_USERINFO_PATTERN = /^https?:\/\/[^/?#]*@/i;
const SOKCHO_HOSTS = new Set(["sokcho.go.kr", "www.sokcho.go.kr"]);
const SOKCHO_FACILITIES_HOSTS = new Set(["sokchosiseol.or.kr", "www.sokchosiseol.or.kr"]);
const SOKCHO_LIBRARY_HOST = "library.sokcho.go.kr";
const SOKCHO_CULTURAL_FOUNDATION_HOSTS = new Set(["sokchocf.or.kr", "www.sokchocf.or.kr"]);
const MCST_HOSTS = new Set(["mcst.go.kr", "www.mcst.go.kr"]);

// HTTPS 연결을 지원하지 않는 속초 공식·준공식 기관 도메인만 http:// 행사 상세 URL을 예외 허용한다(2026-12-15).
// 속초문화관광재단(sokchocf.or.kr)은 2026-12-15 SSL 인증서 발급으로 HTTPS가 동작하므로 제외했다.
// 기관이 HTTPS를 지원하게 되면 이 목록과 DB CHECK 제약에서 함께 제거한다.
const ALLOWED_HTTP_SOURCE_HOSTS = new Set([
  "sc1365.or.kr",
  "www.sc1365.or.kr", // 속초시자원봉사센터
  "sokchosports.com",
  "www.sokchosports.com", // 속초시체육회
  "happysokcho.org",
  "www.happysokcho.org", // 속초시사회복지협의회
  "sokcho21.kr",
  "www.sokcho21.kr", // 속초시지속가능발전협의회
]);

const SOKCHO_ARTICLE_PATHS = new Set([
  "/ct/museum/archives/notice/news",
  "/ct/tour/tour_guide/news",
  "/sc/portal/sokchonews/notice",
  "/sc/portal/sokchonews/pressrelease",
]);

const GENERIC_LAST_PATH_SEGMENT = /^(?:(?:[a-z0-9_-]*list)|boards|events|home|index|notices|programs)(?:\.[a-z0-9]+)?$/i;
const AUTH_PATH_SEGMENT = /^(?:auth|login|sign-?in)(?:\.[a-z0-9]+)?$/i;

const KNOWN_GENERIC_PATHS = new Set([
  "/sc/portal",
  "/sc/event",
  "/ct/culture/events",
  "/sc/portal/sokchonews/notification",
  "/bbs/event.do",
]);

export function canonicalizeSourceUrl(value: string) {
  try {
    const url = new URL(value);
    url.searchParams.sort();
    return url.toString();
  } catch {
    return value;
  }
}

export function extractSourceExternalId(value: string) {
  try {
    const url = new URL(value);
    for (const [key, id] of url.searchParams.entries()) {
      if (EVENT_ID_QUERY_KEYS.includes(key.toLowerCase()) && id.trim()) return id.trim();
    }

    const pathId = url.pathname.match(/\/(?:post|movie)\/([^/]+)\/?$/i)?.[1];
    if (pathId) return decodeURIComponent(pathId);

    if (OFFICIAL_IMAGE_PATTERN.test(url.pathname)) {
      return decodeURIComponent(url.pathname.split("/").filter(Boolean).at(-1) ?? "") || null;
    }
  } catch {
    return null;
  }
  return null;
}

function queryValues(url: URL, key: string) {
  return [...url.searchParams.entries()]
    .filter(([candidate]) => candidate.toLowerCase() === key.toLowerCase())
    .map(([, value]) => value.trim());
}

function hasQueryValue(url: URL, key: string) {
  return queryValues(url, key).some(Boolean);
}

function isSokchoDetailUrl(url: URL, path: string) {
  if (path.toLowerCase() === "/sc/event/program") return hasQueryValue(url, "eventSeq");
  if (SOKCHO_ARTICLE_PATHS.has(path.toLowerCase())) return hasQueryValue(url, "articleSeq");
  if (path.toLowerCase() === "/ct/tour/attraction") return hasQueryValue(url, "contentSeq");
  if (path.toLowerCase() === "/ct/culture/events/schedule") return true;

  return /^\/(?:sc\/)?upload\/popupzone\/(?:.+\/)?[^/]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(path);
}

function isSokchoFacilitiesDetailUrl(url: URL, path: string) {
  if (path.toLowerCase() !== "/bbs/event.do") return false;
  const modes = queryValues(url, "bmode");
  return modes.length > 0
    && modes.every((mode) => mode.toLowerCase() === "view")
    && hasQueryValue(url, "articleseq");
}

function isSokchoLibraryDetailUrl(path: string) {
  // 강좌·행사 신청 상세(`/lecture-event/160`)도 행사별 원문이다. 목록은 `/lecture-event/list/all`이라 숫자로 가른다(2026-11-21).
  return /\/(?:post|movie)\/[^/]+$/i.test(path) || /\/lecture-event\/\d+$/i.test(path);
}

function isMcstDetailUrl(url: URL, path: string) {
  return path.toLowerCase() === "/site/s_culture/festival/festivalview.jsp"
    && hasQueryValue(url, "pSeq");
}

function hasAuthenticationPath(path: string) {
  const segments = path.split("/").filter(Boolean);
  return segments.some((segment) => AUTH_PATH_SEGMENT.test(segment));
}

function isGenericPath(path: string) {
  const segments = path.split("/").filter(Boolean);
  return segments.length === 0 || GENERIC_LAST_PATH_SEGMENT.test(segments.at(-1) ?? "");
}

function hasEventIdQueryParam(url: URL) {
  for (const [key, id] of url.searchParams.entries()) {
    if (EVENT_ID_QUERY_KEYS.includes(key.toLowerCase()) && id.trim()) return true;
  }
  return false;
}

function isQueryIdDetailUrl(url: URL, path: string) {
  if (isGenericPath(path) || OFFICIAL_IMAGE_PATTERN.test(path)) return false;
  return hasEventIdQueryParam(url);
}

function isSokchoCulturalFoundationDetailUrl(url: URL, path: string) {
  // 속초문화관광재단 공지·행사 게시판은 목록(/sokchocf/community/notice)과 상세가 경로가 같고
  // articleSeq 등 쿼리 식별자 유무로만 갈린다(2026-12-15).
  return isQueryIdDetailUrl(url, path);
}

function isAllowedHttpSourceUrl(url: URL) {
  // HTTP는 검증된 공식·준공식 기관의 정확한 호스트, 기본 포트(80 -> URL.port === ""), 이중 슬래시 없는 경로만 허용한다.
  return url.protocol === "http:"
    && url.port === ""
    && !url.pathname.includes("//")
    && ALLOWED_HTTP_SOURCE_HOSTS.has(url.hostname.toLowerCase());
}

function parseSafeEventSourceUrl(value: string) {
  if (/[\s\\]/.test(value) || RAW_AUTHORITY_USERINFO_PATTERN.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username !== "" || url.password !== "") return null;
    if (url.protocol === "https:") return url;
    if (isAllowedHttpSourceUrl(url)) return url;
    return null;
  } catch {
    return null;
  }
}

export function isLikelyEventDetailUrl(value: string) {
  const url = parseSafeEventSourceUrl(value);
  if (url === null) return false;

  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (hasAuthenticationPath(path)) return false;

  const hostname = url.hostname.toLowerCase();
  if (SOKCHO_HOSTS.has(hostname)) return isSokchoDetailUrl(url, path);
  if (SOKCHO_FACILITIES_HOSTS.has(hostname)) return isSokchoFacilitiesDetailUrl(url, path);
  if (hostname === SOKCHO_LIBRARY_HOST) return isSokchoLibraryDetailUrl(path);
  if (SOKCHO_CULTURAL_FOUNDATION_HOSTS.has(hostname)) return isSokchoCulturalFoundationDetailUrl(url, path);
  if (ALLOWED_HTTP_SOURCE_HOSTS.has(hostname)) return isQueryIdDetailUrl(url, path);
  if (MCST_HOSTS.has(hostname)) return isMcstDetailUrl(url, path);

  if (isGenericPath(path)) return false;

  if (extractSourceExternalId(value)) return true;

  if (path === "/") return false;
  if (KNOWN_GENERIC_PATHS.has(path.toLowerCase())) return false;

  return true;
}

/**
 * 관리자 행사 폼에서 허용하는 행사 안내 URL인지 검사한다.
 * - HTTPS는 경로 형태와 관계없이(userinfo·공백·역슬래시 제외) 허용한다.
 * - HTTP는 HTTPS 미지원 공식 기관의 행사 상세 URL만 예외 허용한다(2026-12-15).
 */
export function isAllowedEventSourceUrl(value: string) {
  const url = parseSafeEventSourceUrl(value);
  if (url === null) return false;
  if (url.protocol === "https:") return true;
  return isLikelyEventDetailUrl(value);
}
