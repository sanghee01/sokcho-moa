"use server";

import {
  readHomeBannerImageFile,
  removeUnsavedHomeBannerImage,
  uploadHomeBannerImage,
} from "@/features/banners/admin/image/storage";
import type { HomeBannerImageUploadState } from "@/features/banners/admin/image/upload-state";
import { getHomeBannerAspectNotice, isHomeBannerImageSlot } from "@/features/banners/model/home-banner";
import { requireAdmin } from "@/lib/auth/admin";
import { formString } from "@/lib/form-data";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

function imageUploadFailed(
  previousState: HomeBannerImageUploadState,
  formData: FormData,
  message: string,
): HomeBannerImageUploadState {
  const file = formData.get("image");
  return {
    error: message,
    notice: null,
    publicUrl: null,
    uploadedPath: previousState.uploadedPath,
    selectionToken: formString(formData, "imageSelectionToken") || null,
    fileName: file instanceof File && file.size > 0 ? file.name : null,
  };
}

/**
 * 배너 이미지 한 장을 폼 저장 전에 미리 올린다. 모바일·PC 두 장을 한 요청에 담으면 요청 상한(4MB)을 넘을 수 있어 칸마다 따로 올린다.
 * 저장하지 않고 다른 파일로 다시 올리면 앞서 올린 파일은 지운다. 이미 저장한 배너가 그 파일을 쓰면 남긴다.
 */
export async function uploadHomeBannerImageAction(
  previousState: HomeBannerImageUploadState,
  formData: FormData,
): Promise<HomeBannerImageUploadState> {
  await requireAdmin();

  const slot = formString(formData, "slot");
  if (!isHomeBannerImageSlot(slot)) return imageUploadFailed(previousState, formData, "이미지 자리를 확인해 주세요.");

  const selectedImage = readHomeBannerImageFile(formData);
  if (selectedImage.error) return imageUploadFailed(previousState, formData, selectedImage.error);
  if (!selectedImage.file) return imageUploadFailed(previousState, formData, "업로드할 이미지를 선택하세요.");

  const selectionToken = formString(formData, "imageSelectionToken");
  if (!selectionToken) return imageUploadFailed(previousState, formData, "이미지를 다시 선택해 주세요.");

  const client = await createSessionSupabaseClient();

  const upload = await uploadHomeBannerImage(client, slot, selectedImage.file);
  if (upload.error || !upload.image) {
    return imageUploadFailed(previousState, formData, upload.error ?? "이미지를 업로드하지 못했습니다.");
  }

  const previousPath = formString(formData, "previousUploadedImagePath");
  if (previousPath !== upload.image.path) await removeUnsavedHomeBannerImage(client, previousPath);

  return {
    error: null,
    notice: upload.image.isAspectMatch ? null : getHomeBannerAspectNotice(slot),
    publicUrl: upload.image.publicUrl,
    uploadedPath: upload.image.path,
    selectionToken,
    fileName: selectedImage.file.name,
  };
}
