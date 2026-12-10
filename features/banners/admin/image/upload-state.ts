/** 홈 배너 이미지 업로드 action(`features/banners/admin/image/actions.ts`)과 업로드 칸이 주고받는 상태. */
export interface HomeBannerImageUploadState {
  error: string | null;
  /** 올렸지만 자리 비율과 달라 흐린 배경으로 채운다는 안내. 오류가 아니다. */
  notice: string | null;
  publicUrl: string | null;
  uploadedPath: string | null;
  selectionToken: string | null;
  fileName: string | null;
}

export const initialHomeBannerImageUploadState: HomeBannerImageUploadState = {
  error: null,
  notice: null,
  publicUrl: null,
  uploadedPath: null,
  selectionToken: null,
  fileName: null,
};
