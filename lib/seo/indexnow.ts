import { getPublicEnv } from "@/lib/env";

export const INDEXNOW_KEY = "4d8f5c2e1a7b4c9d8e6f0a3b5c7d9e12";
export const INDEXNOW_KEY_PATH = "/indexnow-key.txt";

const INDEXNOW_ENDPOINT = "https://searchadvisor.naver.com/indexnow";

export function buildIndexNowPayload(paths: readonly string[], siteUrl: string) {
  const homeUrl = new URL("/", siteUrl);
  const urlList = paths
    .map((path) => new URL(path, homeUrl))
    .filter((url) => url.origin === homeUrl.origin)
    .map((url) => url.toString());

  return {
    host: homeUrl.host,
    key: INDEXNOW_KEY,
    keyLocation: new URL(INDEXNOW_KEY_PATH, homeUrl).toString(),
    urlList: Array.from(new Set(urlList)),
  };
}

export async function notifyIndexNow(paths: readonly string[]) {
  const siteUrl = getPublicEnv().NEXT_PUBLIC_SITE_URL;
  const homeUrl = new URL("/", siteUrl);
  if (homeUrl.hostname === "localhost" || homeUrl.hostname === "127.0.0.1") return false;
  return sendIndexNow(paths, siteUrl);
}

/**
 * 네이버 IndexNow로 바뀐 주소를 보낸다. 관리자 저장(notifyIndexNow)과 블로그 발행 뒤 수동 실행(scripts/blog-indexnow.ts)이 함께 쓴다.
 * 블로그 script는 환경 변수 없이 운영 주소를 직접 넘기므로 사이트 주소를 인자로 받는다(2026-12-09).
 */
export async function sendIndexNow(paths: readonly string[], siteUrl: string) {
  const payload = buildIndexNowPayload(paths, siteUrl);
  if (payload.urlList.length === 0) return false;

  try {
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (response.status !== 200 && response.status !== 202) {
      console.warn("IndexNow 갱신 요청을 처리하지 못했습니다.", response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.warn("IndexNow 갱신 요청 중 네트워크 오류가 발생했습니다.", error);
    return false;
  }
}
