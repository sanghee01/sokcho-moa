import { PLACE_IMAGE_MAX_BYTES, PLACE_IMAGE_MAX_MB } from "@/features/places/admin/image/rules";
import { isSupportedRasterImageBytes } from "@/lib/image-signature";

const MAX_INPUT_PIXELS = 40_000_000;
const PRIMARY_MAX_WIDTH_PX = 1_200;
const COMPACT_MAX_WIDTH_PX = 900;

export class PlaceImageOptimizationError extends Error {}

/**
 * 원본을 키우지 않는 범위에서 가장 큰 3:2(가로:세로) 크기를 구한다.
 * sharp의 withoutEnlargement는 목표 가로·세로가 모두 원본보다 클 때 비율 자르기까지 건너뛰어,
 * 작은 정사각·세로 사진이 3:2로 잘리지 않고 원래 비율로 남기 때문에 목표 크기를 먼저 계산한다.
 */
function resolveThreeByTwoSize(sourceWidth: number, sourceHeight: number, maxWidth: number) {
  const maxHeight = Math.round((maxWidth * 2) / 3);
  const boundedWidth = Math.min(sourceWidth, maxWidth);
  const boundedHeight = Math.min(sourceHeight, maxHeight);

  if (boundedWidth * 2 <= boundedHeight * 3) {
    const width = Math.max(1, boundedWidth);
    return { width, height: Math.max(1, Math.round((width * 2) / 3)) };
  }
  const height = Math.max(1, boundedHeight);
  return { width: Math.max(1, Math.round((height * 3) / 2)), height };
}

async function encodeWebp(input: ArrayBuffer | Uint8Array, quality: number, maxWidth: number) {
  // 네이티브 모듈(sharp)은 실제로 이미지를 올릴 때만 불러온다. 새 이미지 없이 명소를 저장할 때는 플랫폼별 바이너리가 없어도 동작해야 한다.
  const { default: sharp } = await import("sharp");
  const metadata = await sharp(input, { animated: false, failOn: "error", limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("Missing image dimensions");
  }
  const isTransposed = (metadata.orientation ?? 1) >= 5;
  const sourceWidth = isTransposed ? metadata.height : metadata.width;
  const sourceHeight = isTransposed ? metadata.width : metadata.height;
  const { width, height } = resolveThreeByTwoSize(sourceWidth, sourceHeight, maxWidth);

  return sharp(input, { animated: false, failOn: "error", limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({ width, height, fit: "cover" })
    .webp({ quality, effort: 4 })
    .toBuffer();
}

/** 장소 상세·지도 카드용 대표 사진을 3:2 비율 WebP(최대 1200×800)로 바꾼다. 처음 품질로 크기를 넘으면 한 번 더 줄여 본다. */
export async function optimizePlaceImage(input: ArrayBuffer | Uint8Array) {
  // Content-Type만 믿지 않고 sharp에 넘기기 전에 JPEG·PNG·WebP 매직바이트를 먼저 확인한다(2026-12-14).
  if (!isSupportedRasterImageBytes(input)) {
    throw new PlaceImageOptimizationError("이미지를 읽거나 최적화하지 못했습니다. JPG, PNG 또는 WebP 파일인지 확인해 주세요.");
  }
  try {
    const primary = await encodeWebp(input, 82, PRIMARY_MAX_WIDTH_PX);
    if (primary.byteLength <= PLACE_IMAGE_MAX_BYTES) return primary;

    const compact = await encodeWebp(input, 70, COMPACT_MAX_WIDTH_PX);
    if (compact.byteLength <= PLACE_IMAGE_MAX_BYTES) return compact;
  } catch (error) {
    console.error("Place image optimization failed", error);
    throw new PlaceImageOptimizationError("이미지를 읽거나 최적화하지 못했습니다. JPG, PNG 또는 WebP 파일인지 확인해 주세요.");
  }

  throw new PlaceImageOptimizationError(`최적화한 이미지가 ${PLACE_IMAGE_MAX_MB}MB를 넘습니다. 더 작은 원본을 사용해 주세요.`);
}
