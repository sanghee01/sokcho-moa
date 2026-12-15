import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

interface ExtractPublicStoragePathOptions {
  /** 예: "/storage/v1/object/public/event-images/" */
  marker: string;
  /** 예: "events/" */
  prefix: string;
  /** 지정하면 이 origin과 일치하는 URL만 허용한다. */
  expectedOrigin?: string | null;
}

/** Supabase client의 Storage publicUrl에서 실제 origin을 꺼낸다. 테스트용 최소 fake client처럼 getPublicUrl이 없으면 null. */
export function getStorageClientOrigin(client: SupabaseClient, bucket: string) {
  const storageBucket = client.storage.from(bucket);
  if (typeof storageBucket.getPublicUrl !== "function") return null;
  try {
    return new URL(storageBucket.getPublicUrl("").data.publicUrl).origin;
  } catch {
    return null;
  }
}

/**
 * Storage object 경로가 prefix 아래의 정규(canonical) 상대 경로인지 확인한다(2026-12-15).
 * 빈 파일명, 빈 세그먼트(//), 점 세그먼트(.·..), 백슬래시, 쿼리(?), 프래그먼트(#), 퍼센트(%)를 모두 거부한다.
 */
export function isSafeStorageObjectPath(path: string | null, prefix: string): path is string {
  if (path === null || !path.startsWith(prefix)) return false;
  if (/[\\?#%]/.test(path)) return false;
  const rest = path.slice(prefix.length);
  if (rest.length === 0) return false;
  return rest.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== "..");
}

/**
 * 우리 Supabase Storage 공개 URL에서 bucket 안 경로를 안전하게 꺼낸다(2026-12-15).
 * 원문 URL이 정규 공개 URL(`${origin}${marker}${encodeURI(path)}`)과 완전히 일치할 때만 경로를 돌려주어,
 * 끝 ?·#, /./, % 인코딩, 대문자 호스트, 기본 포트, userinfo 등으로 DB 참조 검사를 우회하는 입력을 원천 차단한다.
 */
export function extractPublicStoragePath(
  url: string | null,
  { marker, prefix, expectedOrigin }: ExtractPublicStoragePathOptions,
) {
  if (!url || /[\\?#]/.test(url)) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  if (expectedOrigin !== undefined && expectedOrigin !== null && parsed.origin !== expectedOrigin) return null;
  if (!parsed.pathname.startsWith(marker)) return null;

  let path: string;
  try {
    path = decodeURIComponent(parsed.pathname.slice(marker.length));
  } catch {
    return null;
  }

  if (!isSafeStorageObjectPath(path, prefix)) return null;
  if (url !== `${parsed.origin}${marker}${encodeURI(path)}`) return null;
  return path;
}
