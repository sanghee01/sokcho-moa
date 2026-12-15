import { z } from "zod";

interface HttpUrlSchemaMessages {
  invalidUrl?: string;
  unsupportedProtocol?: string;
}

export function isHttpUrl(value: string) {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** 외부 링크를 화면에 그릴 때 http·https만 허용해 javascript:·data: 스킴 유입을 막는다(2026-12-14). */
export function toSafeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  return isHttpUrl(value) ? value : null;
}

/** http·https 절대 URL만 받는 schema. 폼마다 기존 오류 문구를 쓰도록 문구를 인자로 받는다. */
export function createHttpUrlSchema(messages: HttpUrlSchemaMessages = {}) {
  return z.string()
    .url(messages.invalidUrl)
    .refine(isHttpUrl, messages.unsupportedProtocol ?? messages.invalidUrl);
}

export const httpUrlSchema = createHttpUrlSchema();

/** 사이트 안 경로나 이미 절대인 주소를 절대 주소로 바꾼다. 구조화 데이터(JSON-LD)의 url·image가 쓴다(행사·가볼만한 곳 seo.ts에 같은 함수가 따로 있었음, 2026-11-29). */
export function absoluteUrl(value: string, siteUrl: string) {
  return new URL(value, siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`).toString();
}
