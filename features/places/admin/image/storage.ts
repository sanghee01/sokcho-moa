import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { PlaceImageOptimizationError, optimizePlaceImage } from "@/features/places/admin/image/optimize";
import { isAllowedPlaceImageType, validatePlaceImage } from "@/features/places/admin/image/rules";
import { createPlaceImageThumbnail } from "@/features/places/admin/image/thumbnail";
import {
  getPlaceImageThumbnailPath,
  PLACE_IMAGE_BUCKET,
  PLACE_IMAGE_PUBLIC_URL_MARKER,
} from "@/features/places/model/place-photo";
import {
  extractPublicStoragePath,
  getStorageClientOrigin,
  isSafeStorageObjectPath,
} from "@/lib/supabase/storage-url";

const UPLOAD_FAILED_MESSAGE = "이미지를 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.";

export function readPlaceImageFile(formData: FormData) {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return { file: null, error: null };

  const error = validatePlaceImage(file);
  return error ? { file: null, error } : { file, error: null };
}

export async function uploadPlaceImage(client: SupabaseClient, file: File) {
  // 저장은 늘 WebP로 최적화하므로 원본 형식은 허용 여부만 본다.
  if (!isAllowedPlaceImageType(file.type)) {
    return { image: null, error: "지원하지 않는 파일 형식입니다." };
  }

  try {
    const source = await file.arrayBuffer();
    const detailImage = await optimizePlaceImage(source);
    return await uploadPlaceImageBuffer(client, detailImage, source);
  } catch (error) {
    return {
      image: null,
      error: error instanceof PlaceImageOptimizationError
        ? error.message
        : "이미지를 최적화해 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }
}

/**
 * 상세용(3:2 WebP)과 목록 썸네일(240×240 WebP)을 함께 올린다.
 * 목록 줄(ActivityPlaceRow)은 getPlaceThumbnailUrl()이 돌려준 -thumb.webp 주소를 바로 그리므로,
 * 썸네일 생성이나 저장이 실패하면 먼저 올린 원본도 지우고 실패로 돌려 깨진 썸네일이 남지 않게 한다.
 */
export async function uploadPlaceImageBuffer(
  client: SupabaseClient,
  detailImage: ArrayBuffer | Uint8Array,
  thumbnailSource: ArrayBuffer | Uint8Array = detailImage,
) {
  const path = `places/${crypto.randomUUID()}.webp`;
  const thumbnailPath = getPlaceImageThumbnailPath(path);
  if (!thumbnailPath) return { image: null, error: UPLOAD_FAILED_MESSAGE };

  let thumbnailImage: Uint8Array;
  try {
    thumbnailImage = await createPlaceImageThumbnail(thumbnailSource);
  } catch (error) {
    console.error("Place image thumbnail creation failed", thumbnailPath, error);
    return { image: null, error: "이미지를 최적화해 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }

  const { error } = await client.storage
    .from(PLACE_IMAGE_BUCKET)
    .upload(path, detailImage, {
      contentType: "image/webp",
      upsert: false,
    });
  if (error) return { image: null, error: UPLOAD_FAILED_MESSAGE };

  const { error: thumbnailError } = await client.storage
    .from(PLACE_IMAGE_BUCKET)
    .upload(thumbnailPath, thumbnailImage, {
      contentType: "image/webp",
      upsert: false,
    });
  if (thumbnailError) {
    console.error("Place image thumbnail upload failed", thumbnailPath, thumbnailError.message);
    await removePlaceImage(client, path);
    return { image: null, error: UPLOAD_FAILED_MESSAGE };
  }

  const { data } = client.storage.from(PLACE_IMAGE_BUCKET).getPublicUrl(path);
  return { image: { path, publicUrl: data.publicUrl }, error: null };
}

export async function removePlaceImage(client: SupabaseClient, path: string | null) {
  if (isSafeStorageObjectPath(path, "places/")) {
    // 공개 bucket이라 썸네일을 남기면 지운 사진이 작은 크기로 계속 공개된다. 없는 파일을 지우라고 해도 오류가 아니다.
    const thumbnailPath = getPlaceImageThumbnailPath(path);
    const paths = thumbnailPath ? [path, thumbnailPath] : [path];
    const { error } = await client.storage.from(PLACE_IMAGE_BUCKET).remove(paths);
    if (error) console.error("Place image removal failed", path, error.message);
  }
}

/** 우리 Storage의 장소 사진 공개 URL이면 bucket 안 경로(places/...)를, 정적 파일·행사 이미지·외부 이미지면 null을 돌려준다. */
export function placeImagePathFromPublicUrl(url: string | null, expectedOrigin?: string | null) {
  return extractPublicStoragePath(url, { marker: PLACE_IMAGE_PUBLIC_URL_MARKER, prefix: "places/", expectedOrigin });
}

/**
 * 장소 사진을 바꾸거나 지운 뒤(또는 장소를 삭제한 뒤) 이전 Storage 파일을 정리한다.
 * 공개 bucket이라 남겨 두면 삭제한 사진도 예전 URL로 계속 공개된다.
 * 새 값과 같거나, 다른 장소가 아직 같은 URL을 쓰거나, 정적(/places/...)·외부 이미지면 지우지 않는다.
 */
export async function cleanupUnusedPlaceImage(client: SupabaseClient, previousUrl: string | null, nextUrl: string | null) {
  if (!previousUrl || previousUrl === nextUrl) return;
  const path = placeImagePathFromPublicUrl(previousUrl, getStorageClientOrigin(client, PLACE_IMAGE_BUCKET));
  if (!path) return;

  const { count, error } = await client
    .from("places")
    .select("id", { count: "exact", head: true })
    .eq("image_url", previousUrl);
  if (error) {
    console.error("Place image reference check failed", error.message);
    return;
  }
  if (count === 0) await removePlaceImage(client, path);
}

/**
 * 저장 전에 올렸다가 다른 파일로 바꾼 사진을 지운다. 브라우저가 보낸 경로라 그대로 믿지 않고, 장소가 쓰고 있으면 남긴다.
 * 저장 뒤 같은 수정 화면으로 돌아오면 칸이 직전 업로드 경로를 기억해, 확인 없이 지우면 공개 중인 사진이 사라졌다
 * (2026-12-10, 배너에서 같은 문제를 고친 removeUnsavedHomeBannerImage와 같은 방식).
 */
export async function removeUnsavedPlaceImage(client: SupabaseClient, path: string | null) {
  if (!isSafeStorageObjectPath(path, "places/")) return;
  const { data } = client.storage.from(PLACE_IMAGE_BUCKET).getPublicUrl(path);
  await cleanupUnusedPlaceImage(client, data.publicUrl, null);
}
