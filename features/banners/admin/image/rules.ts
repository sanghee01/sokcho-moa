// 홈 배너 이미지 업로드 규칙의 원본. 업로드 칸(브라우저), 업로드 action, 최적화 결과 검사가 모두 이 값을 쓴다.
// 서버 action 요청 상한(next.config.ts의 4MB) 안에 들어오도록 장소·행사 이미지와 같은 3MB로 둔다.
export const HOME_BANNER_IMAGE_MAX_MB = 3;
export const HOME_BANNER_IMAGE_MAX_BYTES = HOME_BANNER_IMAGE_MAX_MB * 1024 * 1024;
export const HOME_BANNER_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

const allowedHomeBannerImageTypes = new Set(HOME_BANNER_IMAGE_ACCEPT.split(","));

export function isAllowedHomeBannerImageType(type: string) {
  return allowedHomeBannerImageTypes.has(type);
}

export function validateHomeBannerImage(file: Pick<File, "size" | "type">) {
  if (!isAllowedHomeBannerImageType(file.type)) {
    return "지원하지 않는 파일 형식입니다. JPG, PNG, WebP 이미지를 선택해 주세요.";
  }
  if (file.size > HOME_BANNER_IMAGE_MAX_BYTES) {
    const sizeInMb = (file.size / 1024 / 1024).toFixed(1);
    return `선택한 파일은 ${sizeInMb}MB입니다. ${HOME_BANNER_IMAGE_MAX_MB}MB 이하 이미지를 선택해 주세요.`;
  }
  return null;
}
