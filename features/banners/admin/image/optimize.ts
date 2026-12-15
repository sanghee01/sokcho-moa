import { HOME_BANNER_IMAGE_MAX_BYTES, HOME_BANNER_IMAGE_MAX_MB } from "@/features/banners/admin/image/rules";
import { homeBannerImageSpecs, isHomeBannerAspectMatch, type HomeBannerImageSlot } from "@/features/banners/model/home-banner";
import { isSupportedRasterImageBytes } from "@/lib/image-signature";

const MAX_INPUT_PIXELS = 40_000_000;
/** 처음 품질로 용량을 넘으면 이 비율만큼 줄여 한 번 더 만든다. */
const COMPACT_WIDTH_RATIO = 0.75;

export class HomeBannerImageOptimizationError extends Error {}

interface EncodeSize {
  width: number;
  height: number;
  /** cover: 자리 비율로 정확히 맞춰 가장자리 몇 px를 자른다. inside: 자르지 않고 상자 안에 들어오게만 줄인다. */
  fit: "cover" | "inside";
}

/**
 * 저장 크기. 원본을 키우지 않는다.
 * 비율이 맞으면 자리 비율에 정확히 맞춘다(허용 오차 안의 몇 px 차이만 가운데 기준으로 잘림).
 * 비율이 다르면 자르지 않고 원래 비율 그대로 "가로 maxWidth × 자리 비율" 상자 안에 들어오게 줄인다(2026-12-09 사용자 결정).
 */
function resolveEncodeSize(slot: HomeBannerImageSlot, source: { width: number; height: number }, maxWidth: number, isAspectMatch: boolean): EncodeSize {
  const { aspectRatio } = homeBannerImageSpecs[slot];
  if (isAspectMatch) {
    const width = Math.max(1, Math.min(source.width, maxWidth, Math.floor(source.height * aspectRatio)));
    return { width, height: Math.max(1, Math.round(width / aspectRatio)), fit: "cover" };
  }
  const scale = Math.min(1, maxWidth / source.width, maxWidth / aspectRatio / source.height);
  return {
    width: Math.max(1, Math.round(source.width * scale)),
    height: Math.max(1, Math.round(source.height * scale)),
    fit: "inside",
  };
}

async function readOrientedSize(input: ArrayBuffer | Uint8Array) {
  // 네이티브 모듈(sharp)은 실제로 이미지를 올릴 때만 불러온다. 이미지 없이 배너를 저장할 때는 플랫폼별 바이너리가 없어도 동작해야 한다.
  const { default: sharp } = await import("sharp");
  const metadata = await sharp(input, { animated: false, failOn: "error", limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  if (!metadata.width || !metadata.height) throw new Error("Missing image dimensions");
  const isTransposed = (metadata.orientation ?? 1) >= 5;
  return {
    width: isTransposed ? metadata.height : metadata.width,
    height: isTransposed ? metadata.width : metadata.height,
  };
}

async function encodeWebp(input: ArrayBuffer | Uint8Array, quality: number, size: EncodeSize) {
  const { default: sharp } = await import("sharp");
  return sharp(input, { animated: false, failOn: "error", limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({ width: size.width, height: size.height, fit: size.fit, position: "centre", withoutEnlargement: true })
    .webp({ quality, effort: 4 })
    .toBuffer();
}

/**
 * 배너 이미지를 WebP로 바꾼다. 비율이 맞으면 자리 비율로 정확히 맞추고, 다르면 자르지 않고 비율 그대로 줄인다.
 * 화면은 어느 쪽이든 자르지 않고 가운데에 두므로(features/banners/components/home-banner-carousel.tsx) 글자가 잘리지 않는다.
 * 처음 품질로 용량을 넘으면 한 번 더 줄여 본다.
 */
export async function optimizeHomeBannerImage(slot: HomeBannerImageSlot, input: ArrayBuffer | Uint8Array) {
  // Content-Type만 믿지 않고 sharp에 넘기기 전에 JPEG·PNG·WebP 매직바이트를 먼저 확인한다(2026-12-14).
  if (!isSupportedRasterImageBytes(input)) {
    throw new HomeBannerImageOptimizationError("이미지를 읽지 못했습니다. JPG, PNG 또는 WebP 파일인지 확인해 주세요.");
  }
  let source: { width: number; height: number };
  try {
    source = await readOrientedSize(input);
  } catch (error) {
    console.error("Home banner image read failed", error);
    throw new HomeBannerImageOptimizationError("이미지를 읽지 못했습니다. JPG, PNG 또는 WebP 파일인지 확인해 주세요.");
  }

  const isAspectMatch = isHomeBannerAspectMatch(slot, source.width, source.height);
  const { maxWidthPx } = homeBannerImageSpecs[slot];
  try {
    const primary = await encodeWebp(input, 82, resolveEncodeSize(slot, source, maxWidthPx, isAspectMatch));
    if (primary.byteLength <= HOME_BANNER_IMAGE_MAX_BYTES) return { data: primary, isAspectMatch };

    const compactWidth = Math.round(maxWidthPx * COMPACT_WIDTH_RATIO);
    const compact = await encodeWebp(input, 70, resolveEncodeSize(slot, source, compactWidth, isAspectMatch));
    if (compact.byteLength <= HOME_BANNER_IMAGE_MAX_BYTES) return { data: compact, isAspectMatch };
  } catch (error) {
    console.error("Home banner image optimization failed", error);
    throw new HomeBannerImageOptimizationError("이미지를 최적화하지 못했습니다. JPG, PNG 또는 WebP 파일인지 확인해 주세요.");
  }

  throw new HomeBannerImageOptimizationError(`최적화한 이미지가 ${HOME_BANNER_IMAGE_MAX_MB}MB를 넘습니다. 더 작은 원본을 사용해 주세요.`);
}
