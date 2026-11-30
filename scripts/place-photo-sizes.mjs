import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 우리 사이트에 올린 장소 사진(public/places/<slug>.webp)의 가로·세로를 data/place-photo-sizes.json에 적는다.
// 공유 미리보기(og:image)에 크기를 함께 알리면 카카오톡·페이스북이 사진을 받기 전에 자리를 잡는다(2026-11-30).
// 사진마다 크기가 달라 한 값으로 적을 수 없고, 실행 중에 파일을 읽으면 Vercel 함수에 public/ 파일이 없어 읽지 못한다.
// 사진을 더하거나 바꾸면 `node scripts/place-photo-sizes.mjs`로 다시 만든다. 빠지면 tests/unit/place-photo.test.ts가 실패한다.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const photoDir = path.join(root, "public", "places");
const outputPath = path.join(root, "data", "place-photo-sizes.json");

/** WebP 파일 머리에서 가로·세로를 읽는다(VP8 손실, VP8L 무손실, VP8X 확장 형식). */
export function readWebpSize(buffer) {
  const chunk = buffer.toString("ascii", 12, 16);
  if (chunk === "VP8X") return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  if (chunk === "VP8 ") return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  if (chunk === "VP8L") {
    const bits = buffer.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new Error(`WebP 형식을 읽지 못했습니다: ${chunk}`);
}

export function measurePlacePhotos(directory = photoDir) {
  const sizes = {};
  for (const file of fs.readdirSync(directory).sort()) {
    if (!file.endsWith(".webp") || file.endsWith("-thumb.webp")) continue;
    sizes[file.slice(0, -".webp".length)] = readWebpSize(fs.readFileSync(path.join(directory, file)));
  }
  return sizes;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(outputPath, `${JSON.stringify({ sizes: measurePlacePhotos() }, null, 2)}\n`);
  console.log(`장소 사진 크기를 ${path.relative(root, outputPath)}에 적었습니다.`);
}
