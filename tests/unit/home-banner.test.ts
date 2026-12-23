import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { HomeBannerImageOptimizationError, optimizeHomeBannerImage } from "@/features/banners/admin/image/optimize";
import { homeBannerImagePathFromPublicUrl } from "@/features/banners/admin/image/storage";
import { homeBannerFormSchema } from "@/features/banners/admin/schemas";
import { isExternalHomeBannerLink, isHomeBannerAspectMatch } from "@/features/banners/model/home-banner";

// 홈 배너(2026-12-09): 모바일 2:1·PC 4:1 이미지를 올리고, 누르면 http(s) 주소와 사이트 안 경로 모두 같은 탭으로 간다(2026-12-16 사용자 결정).
// 비율이 다른 이미지도 받아서 자르지 않고 가운데에 두고, 남는 곳은 흐린 배경으로 채운다(2026-12-09 사용자 결정).

function solidImage(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: { r: 11, g: 107, b: 136 } } }).png().toBuffer();
}

function bannerForm(values: Partial<Record<"title" | "linkUrl" | "mobileImageUrl" | "desktopImageUrl", string>>) {
  return {
    title: "속초 겨울 바다 축제",
    linkUrl: "https://example.org/festival",
    mobileImageUrl: "https://project.supabase.co/storage/v1/object/public/event-images/banners/m.webp",
    desktopImageUrl: "",
    isPublished: true,
    ...values,
  };
}

describe("배너 이미지 비율", () => {
  it("자리 비율(모바일 2:1, PC 4:1)에 맞는지 본다", () => {
    expect(isHomeBannerAspectMatch("mobile", 1080, 540)).toBe(true);
    expect(isHomeBannerAspectMatch("desktop", 2400, 600)).toBe(true);
  });

  it("만들 때 생기는 몇 px 차이는 맞는 것으로 본다", () => {
    expect(isHomeBannerAspectMatch("mobile", 1080, 548)).toBe(true);
  });

  it("비율이 크게 다르면 맞지 않는 것으로 본다", () => {
    expect(isHomeBannerAspectMatch("mobile", 512, 512)).toBe(false);
    // 모바일 이미지(2:1)를 PC 자리(4:1)에 올린 경우
    expect(isHomeBannerAspectMatch("desktop", 1080, 540)).toBe(false);
  });
});

describe("optimizeHomeBannerImage", () => {
  it("맞는 비율의 이미지를 같은 비율의 WebP로 바꾸고 자리의 최대 폭을 넘기지 않는다", async () => {
    const output = await optimizeHomeBannerImage("mobile", await solidImage(3000, 1500));
    const metadata = await sharp(output.data).metadata();

    expect(output.isAspectMatch).toBe(true);
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(1600);
    expect(metadata.height).toBe(800);
  });

  it("허용 오차 안의 이미지는 가장자리를 잘라 비율을 정확히 맞춘다", async () => {
    const output = await optimizeHomeBannerImage("desktop", await solidImage(2400, 610));
    const metadata = await sharp(output.data).metadata();

    expect((metadata.width ?? 0) / (metadata.height ?? 1)).toBe(4);
  });

  it("작은 원본은 키우지 않는다", async () => {
    const output = await optimizeHomeBannerImage("mobile", await solidImage(800, 400));
    const metadata = await sharp(output.data).metadata();

    expect(metadata.width).toBe(800);
  });

  it("비율이 다른 이미지는 자르지 않고 원래 비율 그대로 저장한다", async () => {
    const output = await optimizeHomeBannerImage("mobile", await solidImage(512, 512));
    const metadata = await sharp(output.data).metadata();

    expect(output.isAspectMatch).toBe(false);
    expect([metadata.width, metadata.height]).toEqual([512, 512]);
  });

  it("비율이 다른 큰 이미지는 자리 크기(모바일 1600×800) 안에 들어오게 줄인다", async () => {
    const output = await optimizeHomeBannerImage("mobile", await solidImage(2000, 2000));
    const metadata = await sharp(output.data).metadata();

    expect([metadata.width, metadata.height]).toEqual([800, 800]);
  });

  it("이미지가 아닌 파일은 읽지 못했다고 알려 준다", async () => {
    await expect(optimizeHomeBannerImage("mobile", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).rejects.toBeInstanceOf(HomeBannerImageOptimizationError);
  });
});

describe("배너 링크", () => {
  it("http(s) 주소만 바깥 링크로 본다", () => {
    expect(isExternalHomeBannerLink("https://example.org/festival")).toBe(true);
    expect(isExternalHomeBannerLink("/notices/abc")).toBe(false);
  });

  it("https 주소와 사이트 안 경로를 받는다", () => {
    expect(homeBannerFormSchema.safeParse(bannerForm({ linkUrl: "https://example.org/festival" })).success).toBe(true);
    expect(homeBannerFormSchema.safeParse(bannerForm({ linkUrl: "/places" })).success).toBe(true);
  });

  it("스크립트 주소, //로 시작하는 다른 사이트, 대문자 프로토콜(DB 제약과 다름)은 거절한다", () => {
    for (const linkUrl of ["javascript:alert(1)", "//evil.example.com", "HTTPS://example.org", "example.org"]) {
      expect(homeBannerFormSchema.safeParse(bannerForm({ linkUrl })).success, linkUrl).toBe(false);
    }
  });

  it("브라우저가 /로 바꿔 읽는 역슬래시가 든 주소는 거절한다", () => {
    // 브라우저는 주소의 \를 /로 읽어 /\evil.com을 //evil.com(다른 사이트)으로 연다.
    for (const linkUrl of ["/\\evil.example.com", "/events\\..\\x", "https://example.org\\@evil.example.com"]) {
      expect(homeBannerFormSchema.safeParse(bannerForm({ linkUrl })).success, linkUrl).toBe(false);
    }
  });
});

describe("배너 이미지 입력", () => {
  it("모바일 이미지가 없으면 저장하지 않는다", () => {
    expect(homeBannerFormSchema.safeParse(bannerForm({ mobileImageUrl: "" })).success).toBe(false);
  });

  it("경로가 없는 이미지 주소(\"/\")는 DB 제약처럼 거절한다", () => {
    expect(homeBannerFormSchema.safeParse(bannerForm({ mobileImageUrl: "/" })).success).toBe(false);
    expect(homeBannerFormSchema.safeParse(bannerForm({ desktopImageUrl: "/" })).success).toBe(false);
  });

  it("PC 이미지는 비우면 null로 저장한다", () => {
    const parsed = homeBannerFormSchema.parse(bannerForm({ desktopImageUrl: "  " }));
    expect(parsed.desktopImageUrl).toBeNull();
  });

  it("우리 Storage의 배너 경로만 지울 대상으로 본다", () => {
    const base = "https://project.supabase.co/storage/v1/object/public/event-images/";
    expect(homeBannerImagePathFromPublicUrl(`${base}banners/a.webp`)).toBe("banners/a.webp");
    expect(homeBannerImagePathFromPublicUrl(`${base}events/a.webp`)).toBeNull();
    expect(homeBannerImagePathFromPublicUrl(`${base}banners/../events/a.webp`)).toBeNull();
    expect(homeBannerImagePathFromPublicUrl("/sample-banners/festival-mobile.svg")).toBeNull();
  });
});
