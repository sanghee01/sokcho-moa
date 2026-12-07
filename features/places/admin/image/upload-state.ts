/** 장소 대표 사진 업로드 action(`features/places/admin/image/actions.ts`)과 업로드 필드가 주고받는 상태. */
export interface PlaceImageUploadState {
  error: string | null;
  publicUrl: string | null;
  uploadedPath: string | null;
  selectionToken: string | null;
  fileName: string | null;
}
