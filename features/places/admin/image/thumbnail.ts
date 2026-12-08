/**
 * 가볼만한 곳 목록 줄 오른쪽의 80×80px 정사각 썸네일(.ai/DESIGN.md ActivityPlaceRow).
 * 3배 화면에서도 선명하도록 정적 사진(public/places/<slug>-thumb.webp)과 같은 240×240 WebP로 만든다.
 */
export const PLACE_IMAGE_THUMBNAIL_SIZE_PX = 240;
const PLACE_IMAGE_THUMBNAIL_QUALITY = 75;
const MAX_INPUT_PIXELS = 40_000_000;

export async function createPlaceImageThumbnail(input: ArrayBuffer | Uint8Array) {
  // optimize.ts와 같은 이유로 sharp는 썸네일을 만들 때만 불러온다.
  const { default: sharp } = await import("sharp");

  return sharp(input, { animated: false, failOn: "error", limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({
      width: PLACE_IMAGE_THUMBNAIL_SIZE_PX,
      height: PLACE_IMAGE_THUMBNAIL_SIZE_PX,
      fit: "cover",
    })
    .webp({ quality: PLACE_IMAGE_THUMBNAIL_QUALITY, effort: 4 })
    .toBuffer();
}
