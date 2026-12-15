import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { HomeBannerImageOptimizationError, optimizeHomeBannerImage } from "@/features/banners/admin/image/optimize";
import { isAllowedHomeBannerImageType, validateHomeBannerImage } from "@/features/banners/admin/image/rules";
import type { HomeBannerImageSlot } from "@/features/banners/model/home-banner";
import { EVENT_IMAGE_BUCKET, EVENT_IMAGE_PUBLIC_URL_MARKER } from "@/features/events/model/event-image-thumbnail";
import {
  extractPublicStoragePath,
  getStorageClientOrigin,
  isSafeStorageObjectPath,
} from "@/lib/supabase/storage-url";

// 새 bucket을 만들지 않고 기존 공개 bucket(event-images)의 banners/ 경로를 쓴다. 장소 사진(places/)과 같은 방식이다.
const HOME_BANNER_IMAGE_PREFIX = "banners/";
const UPLOAD_FAILED_MESSAGE = "이미지를 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.";

export function readHomeBannerImageFile(formData: FormData) {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return { file: null, error: null };

  const error = validateHomeBannerImage(file);
  return error ? { file: null, error } : { file, error: null };
}

export async function uploadHomeBannerImage(client: SupabaseClient, slot: HomeBannerImageSlot, file: File) {
  // 저장은 늘 WebP로 최적화하므로 원본 형식은 허용 여부만 본다.
  if (!isAllowedHomeBannerImageType(file.type)) {
    return { image: null, error: "지원하지 않는 파일 형식입니다." };
  }

  let optimized: Awaited<ReturnType<typeof optimizeHomeBannerImage>>;
  try {
    optimized = await optimizeHomeBannerImage(slot, await file.arrayBuffer());
  } catch (error) {
    return {
      image: null,
      error: error instanceof HomeBannerImageOptimizationError
        ? error.message
        : "이미지를 최적화해 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

  const path = `${HOME_BANNER_IMAGE_PREFIX}${crypto.randomUUID()}.webp`;
  const { error } = await client.storage
    .from(EVENT_IMAGE_BUCKET)
    .upload(path, optimized.data, { contentType: "image/webp", upsert: false });
  if (error) {
    console.error("Home banner image upload failed", path, error.message);
    return { image: null, error: UPLOAD_FAILED_MESSAGE };
  }

  const { data } = client.storage.from(EVENT_IMAGE_BUCKET).getPublicUrl(path);
  return { image: { path, publicUrl: data.publicUrl, isAspectMatch: optimized.isAspectMatch }, error: null };
}

function isHomeBannerImagePath(path: string | null): path is string {
  return isSafeStorageObjectPath(path, HOME_BANNER_IMAGE_PREFIX);
}

export async function removeHomeBannerImage(client: SupabaseClient, path: string | null) {
  if (!isHomeBannerImagePath(path)) return;
  // 없는 파일을 지우라고 해도 오류가 아니다.
  const { error } = await client.storage.from(EVENT_IMAGE_BUCKET).remove([path]);
  if (error) console.error("Home banner image removal failed", path, error.message);
}

/** 우리 Storage의 배너 이미지 공개 URL이면 bucket 안 경로(banners/...)를, 정적 파일·바깥 이미지면 null을 돌려준다. */
export function homeBannerImagePathFromPublicUrl(url: string | null, expectedOrigin?: string | null) {
  return extractPublicStoragePath(url, { marker: EVENT_IMAGE_PUBLIC_URL_MARKER, prefix: HOME_BANNER_IMAGE_PREFIX, expectedOrigin });
}

/**
 * 배너 이미지를 바꾸거나 배너를 지운 뒤 더는 쓰지 않는 Storage 파일을 지운다.
 * 공개 bucket이라 남겨 두면 내린 배너 이미지가 예전 URL로 계속 공개된다.
 * 다른 배너가 아직 같은 URL을 쓰면 지우지 않는다.
 */
export async function cleanupUnusedHomeBannerImages(client: SupabaseClient, previousUrls: readonly (string | null)[], nextUrls: readonly (string | null)[]) {
  const clientOrigin = getStorageClientOrigin(client, EVENT_IMAGE_BUCKET);
  for (const previousUrl of new Set(previousUrls)) {
    if (!previousUrl || nextUrls.includes(previousUrl)) continue;
    const path = homeBannerImagePathFromPublicUrl(previousUrl, clientOrigin);
    if (!path) continue;

    // URL에 ":"·"."이 있어 PostgREST의 or() 문자열에 넣으면 따옴표 처리가 까다롭다. 칸마다 eq()로 따로 센다.
    const references = await Promise.all((["mobile_image_url", "desktop_image_url"] as const).map((column) => client
      .from("home_banners")
      .select("id", { count: "exact", head: true })
      .eq(column, previousUrl)));
    const failed = references.find((reference) => reference.error);
    if (failed?.error) {
      console.error("Home banner image reference check failed", failed.error.message);
      continue;
    }
    if (references.every((reference) => reference.count === 0)) await removeHomeBannerImage(client, path);
  }
}

/**
 * 저장 전에 올렸다가 다른 파일로 바꾼 이미지를 지운다. 브라우저가 보낸 경로라 그대로 믿지 않고, 배너가 쓰고 있으면 남긴다.
 * 저장 뒤 같은 수정 화면으로 돌아오면 칸이 직전 업로드 경로를 기억해, 확인 없이 지우면 공개 중인 이미지가 사라졌다(2026-12-09 리뷰).
 */
export async function removeUnsavedHomeBannerImage(client: SupabaseClient, path: string | null) {
  if (!isHomeBannerImagePath(path)) return;
  const { data } = client.storage.from(EVENT_IMAGE_BUCKET).getPublicUrl(path);
  await cleanupUnusedHomeBannerImages(client, [data.publicUrl], []);
}
