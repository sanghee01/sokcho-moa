import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { placeFormSchema } from "@/features/places/admin/schemas";
import {
  getPlaceImageThumbnailPath,
  getPlacePhotoSize,
  getPlaceThumbnailUrl,
  selectPlacePhoto,
} from "@/features/places/model/place-photo";

const STORAGE_BASE = "https://project.supabase.co/storage/v1/object/public/event-images";

const base = { name: "속초 엑스포타워", imageUrl: "/places/expo-tower.webp", imageCredit: "사진: 홍길동, CC BY-SA 4.0 (위키미디어 공용)", imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Example.jpg", imageAlt: "청초호 옆에 선 엑스포타워 전경" };

// 사진은 재게시 조건이 출처 표시인 것만 쓴다. 출처 없는 사진은 화면에 싣지 않는다.
describe("selectPlacePhoto", () => {
  it("사진과 출처가 있으면 화면용 사진과 썸네일 경로를 돌려준다", () => {
    expect(selectPlacePhoto(base)).toEqual({
      url: "/places/expo-tower.webp",
      thumbnailUrl: "/places/expo-tower-thumb.webp",
      credit: base.imageCredit,
      sourceUrl: base.imageSourceUrl,
      alt: base.imageAlt,
    });
  });

  it("출처 문구가 없으면 사진을 싣지 않는다", () => {
    expect(selectPlacePhoto({ ...base, imageCredit: null })).toBeNull();
    expect(selectPlacePhoto({ ...base, imageCredit: "   " })).toBeNull();
  });

  it("사진 주소가 없으면 null이다", () => {
    expect(selectPlacePhoto({ ...base, imageUrl: null })).toBeNull();
    expect(selectPlacePhoto({ ...base, imageUrl: "" })).toBeNull();
  });

  it("장면 설명이 없으면 이름을 대체 텍스트로 쓴다", () => {
    expect(selectPlacePhoto({ ...base, imageAlt: null })?.alt).toBe("속초 엑스포타워");
  });

  it("Storage에 올린 장소 사진도 출처가 있으면 원본과 썸네일 URL을 함께 돌려준다", () => {
    const storageUrl = `${STORAGE_BASE}/places/3f2b8c1e-5d4a-4e6b-9c7d-0a1b2c3d4e5f.webp`;
    expect(getPlaceImageThumbnailPath("places/abc.webp")).toBe("places/abc-thumb.webp");
    expect(getPlaceImageThumbnailPath("places/abc-thumb.webp")).toBeNull();
    expect(getPlaceImageThumbnailPath("events/abc.webp")).toBeNull();
    expect(getPlaceImageThumbnailPath("places/../events/abc.webp")).toBeNull();

    expect(selectPlacePhoto({ ...base, imageUrl: storageUrl })).toEqual({
      url: storageUrl,
      thumbnailUrl: `${STORAGE_BASE}/places/3f2b8c1e-5d4a-4e6b-9c7d-0a1b2c3d4e5f-thumb.webp`,
      credit: base.imageCredit,
      sourceUrl: base.imageSourceUrl,
      alt: base.imageAlt,
    });
    expect(selectPlacePhoto({ ...base, imageUrl: storageUrl, imageCredit: null })).toBeNull();
  });

  it("바깥 주소나 행사 포스터 경로의 사진은 장소 썸네일이 없다", () => {
    expect(getPlaceThumbnailUrl("https://example.com/photo.jpg")).toBeNull();
    expect(getPlaceThumbnailUrl("/places/../secret.webp")).toBeNull();
    expect(getPlaceThumbnailUrl(`${STORAGE_BASE}/events/abc.webp`)).toBeNull();
    expect(getPlaceThumbnailUrl(`${STORAGE_BASE}/places/abc-thumb.webp`)).toBeNull();
    expect(selectPlacePhoto({ ...base, imageUrl: "https://example.com/photo.jpg" })?.thumbnailUrl).toBeNull();
  });
});

// 공유 미리보기(og:image)에 사진 크기를 함께 알린다(2026-11-30). 크기 목록은 scripts/place-photo-sizes.mjs가 만든다.
describe("getPlacePhotoSize", () => {
  it("우리 사이트에 올린 사진은 크기를 알고, 바깥 주소는 모른다", () => {
    expect(getPlacePhotoSize("/places/seorak-waterpia.webp")).toEqual({ width: expect.any(Number), height: expect.any(Number) });
    expect(getPlacePhotoSize("https://example.com/photo.jpg")).toBeNull();
    expect(getPlacePhotoSize("/places/no-such-photo.webp")).toBeNull();
  });

  it("public/places의 사진은 모두 크기 목록에 있다", () => {
    const photos = fs.readdirSync(path.join(process.cwd(), "public", "places"))
      .filter((file) => file.endsWith(".webp") && !file.endsWith("-thumb.webp"));
    const missing = photos.filter((file) => getPlacePhotoSize(`/places/${file}`) === null);
    // 사진을 더했으면 `node scripts/place-photo-sizes.mjs`로 크기 목록을 다시 만든다.
    expect(missing).toEqual([]);
  });
});

describe("placeFormSchema의 사진 값", () => {
  const input = {
    slug: "expo-tower", name: "엑스포타워", category: "전망", summary: "", address: "", latitude: "38.19", longitude: "128.59",
    imageUrl: "", imageCredit: "", imageSourceUrl: "", imageAlt: "", officialUrl: "", mapUrl: "", isPublished: true,
    activityCategory: "", tags: [], description: "", hoursSummary: "", closedSummary: "", priceSummary: "", phone: "",
    parkingSummary: "", cautions: "", bookingUrl: "", operationStatus: "open", statusNote: "", statusNoteUntil: "", verifiedOn: "",
  };

  it("우리 사이트 경로, Storage 공개 URL, 외부 http(s) 주소를 받는다", () => {
    const storageUrl = `${STORAGE_BASE}/places/abc.webp`;
    expect(placeFormSchema.parse({ ...input, imageUrl: "/places/expo-tower.webp", imageCredit: "사진: 홍길동, CC0" }).imageUrl).toBe("/places/expo-tower.webp");
    expect(placeFormSchema.parse({ ...input, imageUrl: storageUrl, imageCredit: "사진: 속초시청, 공공누리 제1유형" }).imageUrl).toBe(storageUrl);
    expect(placeFormSchema.parse({ ...input, imageUrl: "https://example.com/a.jpg", imageCredit: "사진: 홍길동, CC0" }).imageUrl).toBe("https://example.com/a.jpg");
  });

  it("사진이 있는데 출처가 없으면 거부하고 출처 칸의 오류로 알린다", () => {
    for (const imageUrl of ["/places/expo-tower.webp", `${STORAGE_BASE}/places/abc.webp`]) {
      const result = placeFormSchema.safeParse({ ...input, imageUrl });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual(["imageCredit"]);
    }
  });

  it("다른 폴더 경로와 http가 아닌 주소는 거부한다", () => {
    expect(placeFormSchema.safeParse({ ...input, imageUrl: "/admin/secret.webp", imageCredit: "출처" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...input, imageUrl: "javascript:alert(1)", imageCredit: "출처" }).success).toBe(false);
  });

  it("사진이 없으면 출처 없이도 저장된다", () => {
    expect(placeFormSchema.parse(input)).toMatchObject({ imageUrl: null, imageCredit: null });
  });
});
