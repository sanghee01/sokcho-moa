// 장소 대표 사진 업로드 규칙의 원본. 업로드 칸(브라우저), 업로드 action, 최적화 결과 검사가 모두 이 값을 쓴다.
export const PLACE_IMAGE_MAX_MB = 3;
export const PLACE_IMAGE_MAX_BYTES = PLACE_IMAGE_MAX_MB * 1024 * 1024;
export const PLACE_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

const allowedPlaceImageTypes = new Set(PLACE_IMAGE_ACCEPT.split(","));

export function isAllowedPlaceImageType(type: string) {
  return allowedPlaceImageTypes.has(type);
}

export function validatePlaceImage(file: Pick<File, "size" | "type">) {
  if (!isAllowedPlaceImageType(file.type)) {
    return "지원하지 않는 파일 형식입니다. JPG, PNG, WebP 이미지를 선택해 주세요.";
  }
  if (file.size > PLACE_IMAGE_MAX_BYTES) {
    const sizeInMb = (file.size / 1024 / 1024).toFixed(1);
    return `선택한 파일은 ${sizeInMb}MB입니다. ${PLACE_IMAGE_MAX_MB}MB 이하 이미지를 선택해 주세요.`;
  }
  return null;
}
