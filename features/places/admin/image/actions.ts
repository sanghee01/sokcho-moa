"use server";

import { requireAdmin } from "@/lib/auth/admin";
import { formString } from "@/lib/form-data";
import { createSessionSupabaseClient } from "@/lib/supabase/server";
import {
  readPlaceImageFile,
  removeUnsavedPlaceImage,
  uploadPlaceImage,
} from "@/features/places/admin/image/storage";
import type { PlaceImageUploadState } from "@/features/places/admin/image/upload-state";

function imageUploadFailed(
  previousState: PlaceImageUploadState,
  formData: FormData,
  message: string,
): PlaceImageUploadState {
  const file = formData.get("image");
  return {
    error: message,
    publicUrl: null,
    uploadedPath: previousState.uploadedPath,
    selectionToken: formString(formData, "imageSelectionToken") || null,
    fileName: file instanceof File && file.size > 0 ? file.name : null,
  };
}

export async function uploadPlaceImageAction(
  previousState: PlaceImageUploadState,
  formData: FormData,
): Promise<PlaceImageUploadState> {
  await requireAdmin();

  const selectedImage = readPlaceImageFile(formData);
  if (selectedImage.error) return imageUploadFailed(previousState, formData, selectedImage.error);
  if (!selectedImage.file) return imageUploadFailed(previousState, formData, "업로드할 이미지를 선택하세요.");

  const selectionToken = formString(formData, "imageSelectionToken");
  if (!selectionToken) return imageUploadFailed(previousState, formData, "이미지를 다시 선택해 주세요.");

  const client = await createSessionSupabaseClient();

  const upload = await uploadPlaceImage(client, selectedImage.file);
  if (upload.error || !upload.image) {
    return imageUploadFailed(previousState, formData, upload.error ?? "이미지를 업로드하지 못했습니다.");
  }

  const previousPath = formString(formData, "previousUploadedImagePath");
  if (previousPath !== upload.image.path) await removeUnsavedPlaceImage(client, previousPath || null);

  return {
    error: null,
    publicUrl: upload.image.publicUrl,
    uploadedPath: upload.image.path,
    selectionToken,
    fileName: selectedImage.file.name,
  };
}
