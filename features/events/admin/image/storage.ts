import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { isAllowedEventImageType, validateEventImage } from "@/features/events/admin/image/rules";
import { EventImageOptimizationError, optimizeEventImage } from "@/features/events/admin/image/optimize";
import { createEventImageThumbnail } from "@/features/events/admin/image/thumbnail";
import {
  EVENT_IMAGE_BUCKET,
  EVENT_IMAGE_PUBLIC_URL_MARKER,
  getEventImageThumbnailPath,
} from "@/features/events/model/event-image-thumbnail";
import {
  extractPublicStoragePath,
  getStorageClientOrigin,
  isSafeStorageObjectPath,
} from "@/lib/supabase/storage-url";

export function readEventImageFile(formData: FormData) {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return { file: null, error: null };

  const error = validateEventImage(file);
  return error ? { file: null, error } : { file, error: null };
}

export async function uploadEventImage(client: SupabaseClient, file: File) {
  // 저장은 늘 WebP로 최적화하므로 원본 형식은 허용 여부만 본다.
  if (!isAllowedEventImageType(file.type)) {
    return { image: null, error: "지원하지 않는 파일 형식입니다." };
  }

  try {
    return await uploadEventImageBuffer(client, await optimizeEventImage(await file.arrayBuffer()));
  } catch (error) {
    return {
      image: null,
      error: error instanceof EventImageOptimizationError
        ? error.message
        : "이미지를 최적화해 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }
}

export async function uploadEventImageBuffer(client: SupabaseClient, image: ArrayBuffer | Uint8Array) {
  const path = `events/${crypto.randomUUID()}.webp`;
  const { error } = await client.storage
    .from(EVENT_IMAGE_BUCKET)
    .upload(path, image, {
      contentType: "image/webp",
      upsert: false,
    });
  if (error) return { image: null, error: "이미지를 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요." };

  await uploadEventImageThumbnail(client, path, image);

  const { data } = client.storage.from(EVENT_IMAGE_BUCKET).getPublicUrl(path);
  return { image: { path, publicUrl: data.publicUrl }, error: null };
}

/**
 * 지도 핀용 썸네일을 원본 옆(이름 규칙)에 저장한다. 썸네일은 보조 파일이라 실패해도 원본 업로드는 성공으로 둔다.
 * 썸네일이 없으면 지도 핀이 원본으로 대신 보인다.
 */
async function uploadEventImageThumbnail(client: SupabaseClient, path: string, image: ArrayBuffer | Uint8Array) {
  const thumbnailPath = getEventImageThumbnailPath(path);
  if (!thumbnailPath) return;
  try {
    const { error } = await client.storage
      .from(EVENT_IMAGE_BUCKET)
      .upload(thumbnailPath, await createEventImageThumbnail(image), {
        contentType: "image/webp",
        upsert: false,
      });
    if (error) console.error("Event image thumbnail upload failed", thumbnailPath, error.message);
  } catch (error) {
    console.error("Event image thumbnail creation failed", thumbnailPath, error);
  }
}

export async function removeEventImage(client: SupabaseClient, path: string | null) {
  if (isSafeStorageObjectPath(path, "events/")) {
    // 공개 bucket이라 썸네일을 남기면 지운 포스터가 작은 크기로 계속 공개된다. 없는 파일을 지우라고 해도 오류가 아니다.
    const thumbnailPath = getEventImageThumbnailPath(path);
    const paths = thumbnailPath ? [path, thumbnailPath] : [path];
    const { error } = await client.storage.from(EVENT_IMAGE_BUCKET).remove(paths);
    if (error) console.error("Event image removal failed", path, error.message);
  }
}

/** 우리 Storage의 행사 이미지 공개 URL이면 bucket 안 경로(events/...)를, 외부 이미지면 null을 돌려준다. */
export function eventImagePathFromPublicUrl(url: string | null, expectedOrigin?: string | null) {
  return extractPublicStoragePath(url, { marker: EVENT_IMAGE_PUBLIC_URL_MARKER, prefix: "events/", expectedOrigin });
}

/**
 * 행사 이미지를 바꾸거나 지운 뒤(또는 행사를 삭제한 뒤) 이전 파일을 정리한다.
 * 공개 bucket이라 남겨 두면 삭제한 행사의 포스터도 예전 URL로 계속 공개된다.
 * 새 값과 같거나, 다른 행사가 아직 같은 URL을 쓰거나, 외부 이미지면 지우지 않는다.
 */
export async function cleanupUnusedEventImage(client: SupabaseClient, previousUrl: string | null, nextUrl: string | null) {
  if (!previousUrl || previousUrl === nextUrl) return;
  const path = eventImagePathFromPublicUrl(previousUrl, getStorageClientOrigin(client, EVENT_IMAGE_BUCKET));
  if (!path) return;

  const { count, error } = await client
    .from("events")
    .select("id", { count: "exact", head: true })
    .eq("image_url", previousUrl);
  if (error) {
    console.error("Event image reference check failed", error.message);
    return;
  }
  if (count === 0) await removeEventImage(client, path);
}

/**
 * 저장 전에 올렸다가 다른 파일로 바꾼 포스터를 지운다. 브라우저가 보낸 경로라 그대로 믿지 않고, 행사가 쓰고 있으면 남긴다(2026-12-14).
 * 배너(removeUnsavedHomeBannerImage)·장소(removeUnsavedPlaceImage)와 같은 방식이다.
 */
export async function removeUnsavedEventImage(client: SupabaseClient, path: string | null) {
  if (!isSafeStorageObjectPath(path, "events/")) return;
  const { data } = client.storage.from(EVENT_IMAGE_BUCKET).getPublicUrl(path);
  await cleanupUnusedEventImage(client, data.publicUrl, null);
}
