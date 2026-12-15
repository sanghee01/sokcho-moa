export type RasterImageMime = "image/jpeg" | "image/png" | "image/webp";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function toUint8Array(input: ArrayBuffer | Uint8Array) {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

/**
 * 업로드·원격 이미지가 실제 JPEG·PNG·WebP 바이트인지 헤더(매직바이트)로 확인한다(2026-12-14).
 * Content-Type 헤더나 확장자만 믿으면 SVG·TIFF·GIF가 이미지 파서(libvips/sharp)로 들어가 파서 취약점 공격면이 넓어진다.
 */
export function detectRasterImageMime(input: ArrayBuffer | Uint8Array): RasterImageMime | null {
  const bytes = toUint8Array(input);
  if (bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.byteLength >= PNG_SIGNATURE.length && PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    return "image/png";
  }
  if (
    bytes.byteLength >= 12
    && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function isSupportedRasterImageBytes(input: ArrayBuffer | Uint8Array) {
  return detectRasterImageMime(input) !== null;
}
