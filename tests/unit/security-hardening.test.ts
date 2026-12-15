import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  createSessionSupabaseClient: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/auth/admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createSessionSupabaseClient: mocks.createSessionSupabaseClient }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));

import nextConfig from "@/next.config";
import { signInAction } from "@/features/auth/actions";
import { optimizeHomeBannerImage, HomeBannerImageOptimizationError } from "@/features/banners/admin/image/optimize";
import { homeBannerImagePathFromPublicUrl, removeUnsavedHomeBannerImage } from "@/features/banners/admin/image/storage";
import { uploadEventImageAction } from "@/features/events/admin/image/actions";
import { EventImageOptimizationError, optimizeEventImage } from "@/features/events/admin/image/optimize";
import { isBlockedAddress } from "@/features/events/admin/image/remote";
import { cleanupUnusedEventImage, eventImagePathFromPublicUrl } from "@/features/events/admin/image/storage";
import type { EventImageUploadState } from "@/features/events/admin/image/upload-state";
import { optimizePlaceImage, PlaceImageOptimizationError } from "@/features/places/admin/image/optimize";
import { placeImagePathFromPublicUrl, removeUnsavedPlaceImage } from "@/features/places/admin/image/storage";
import { detectRasterImageMime } from "@/lib/image-signature";
import { toSafeHttpUrl } from "@/lib/url";

const SUPABASE_ORIGIN = "https://project.supabase.co";
const PUBLIC_PREFIX = `${SUPABASE_ORIGIN}/storage/v1/object/public/event-images/`;
const initialEventUploadState: EventImageUploadState = {
  error: null,
  publicUrl: null,
  uploadedPath: null,
  selectionToken: null,
  fileName: null,
};

const SVG_BYTES = new TextEncoder().encode(
  "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100\" height=\"100\"><rect width=\"100\" height=\"100\" fill=\"#0f766e\"/></svg>",
);

describe("HTTP 보안 응답 헤더", () => {
  it("next.config.ts가 기본 보안 헤더(nosniff, DENY, Referrer-Policy, Permissions-Policy, CSP)를 설정한다", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const rules = await nextConfig.headers!();
    const globalRule = rules.find((rule) => rule.source === "/(.*)");
    expect(globalRule).toBeDefined();

    const headerMap = new Map(globalRule!.headers.map((header) => [header.key.toLowerCase(), header.value]));
    expect(headerMap.get("x-content-type-options")).toBe("nosniff");
    expect(headerMap.get("x-frame-options")).toBe("DENY");
    expect(headerMap.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headerMap.get("permissions-policy")).toContain("camera=()");
    expect(headerMap.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(headerMap.get("content-security-policy")).toContain("object-src 'none'");
  });
});

describe("이미지 최적화 입력 매직바이트 차단", () => {
  it("SVG 바이트가 들어오면 sharp 변환 전에 거절한다", async () => {
    await expect(optimizeEventImage(SVG_BYTES)).rejects.toBeInstanceOf(EventImageOptimizationError);
    await expect(optimizePlaceImage(SVG_BYTES)).rejects.toBeInstanceOf(PlaceImageOptimizationError);
    await expect(optimizeHomeBannerImage("mobile", SVG_BYTES)).rejects.toBeInstanceOf(HomeBannerImageOptimizationError);
  });
});

describe("행사 이미지 재업로드 안전성", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ id: "admin", email: "admin@example.com" });
  });

  function createFakeEventStorageClient(referencedUrls: string[]) {
    const removedPaths: string[] = [];
    const client = {
      from: () => ({
        select: () => ({
          eq: async (_column: string, url: string) => ({ count: referencedUrls.includes(url) ? 1 : 0, error: null }),
        }),
      }),
      storage: {
        from: () => ({
          upload: async () => ({ error: null }),
          getPublicUrl: (path: string) => ({ data: { publicUrl: `${PUBLIC_PREFIX}${path}` } }),
          remove: async (paths: string[]) => {
            removedPaths.push(...paths);
            return { error: null };
          },
        }),
      },
    };
    return { client, removedPaths };
  }

  async function uploadWithPrevious(previousPath: string, referencedUrls: string[]) {
    const png = await sharp({ create: { width: 400, height: 600, channels: 3, background: "#0f766e" } }).png().toBuffer();
    const formData = new FormData();
    formData.set("image", new File([new Uint8Array(png)], "poster.png", { type: "image/png" }));
    formData.set("imageSelectionToken", "token-1");
    formData.set("previousUploadedImagePath", previousPath);

    const { client, removedPaths } = createFakeEventStorageClient(referencedUrls);
    mocks.createSessionSupabaseClient.mockResolvedValue(client);
    const state = await uploadEventImageAction(initialEventUploadState, formData);
    return { state, removedPaths };
  }

  it("이미 저장된 행사가 사용 중인 이전 포스터는 재업로드 시 지우지 않는다", async () => {
    const previousPath = "events/live-poster.webp";
    const { state, removedPaths } = await uploadWithPrevious(previousPath, [`${PUBLIC_PREFIX}${previousPath}`]);
    expect(state.error).toBeNull();
    expect(removedPaths).toEqual([]);
  });

  it("상위 경로(..)나 점 세그먼트(.), 빈 세그먼트, 쿼리(?)·프래그먼트(#)가 섞인 previousUploadedImagePath는 지우지 않는다", async () => {
    const liveUrl = `${PUBLIC_PREFIX}events/live-poster.webp`;
    for (const suspiciousPath of [
      "events/../places/other.webp",
      "events/./live-poster.webp",
      "events/",
      "events//live-poster.webp",
      "events/%6cive-poster.webp",
      "events/live-poster.webp?x=1",
      "events/live-poster.webp?",
      "events/live-poster.webp#x",
      "events/live-poster.webp#",
    ]) {
      const { state, removedPaths } = await uploadWithPrevious(suspiciousPath, [liveUrl]);
      expect(state.error).toBeNull();
      expect(removedPaths).toEqual([]);
    }
  });

  it("저장하지 않은 이전 포스터는 재업로드 시 원본과 썸네일을 지운다", async () => {
    const { state, removedPaths } = await uploadWithPrevious("events/unsaved.webp", []);
    expect(state.error).toBeNull();
    expect(removedPaths).toEqual(["events/unsaved.webp", "events/unsaved-thumb.webp"]);
  });
});

describe("Storage 공개 URL 파싱 안전성", () => {
  it("Storage client origin과 다른 가짜 Storage URL은 거부하고 같은 origin만 허용한다", async () => {
    const evilBase = "https://evil.example.com/storage/v1/object/public/event-images";

    expect(eventImagePathFromPublicUrl(`${evilBase}/events/a.webp`, SUPABASE_ORIGIN)).toBeNull();
    expect(placeImagePathFromPublicUrl(`${evilBase}/places/a.webp`, SUPABASE_ORIGIN)).toBeNull();
    expect(homeBannerImagePathFromPublicUrl(`${evilBase}/banners/a.webp`, SUPABASE_ORIGIN)).toBeNull();

    // 쿼리 문자열에 marker를 끼워 넣은 URL도 pathname 기준이라 거부한다.
    expect(eventImagePathFromPublicUrl(`${SUPABASE_ORIGIN}/?x=/storage/v1/object/public/event-images/events/a.webp`, SUPABASE_ORIGIN)).toBeNull();

    expect(eventImagePathFromPublicUrl(`${PUBLIC_PREFIX}events/a.webp`, SUPABASE_ORIGIN)).toBe("events/a.webp");
    expect(placeImagePathFromPublicUrl(`${PUBLIC_PREFIX}places/a.webp`, SUPABASE_ORIGIN)).toBe("places/a.webp");
    expect(homeBannerImagePathFromPublicUrl(`${PUBLIC_PREFIX}banners/a.webp`, SUPABASE_ORIGIN)).toBe("banners/a.webp");

    const removed: string[] = [];
    const client = {
      from: () => ({ select: () => ({ eq: async () => ({ count: 0, error: null }) }) }),
      storage: {
        from: () => ({
          getPublicUrl: (path: string) => ({ data: { publicUrl: `${PUBLIC_PREFIX}${path}` } }),
          remove: async (paths: string[]) => {
            removed.push(...paths);
            return { error: null };
          },
        }),
      },
    } as never;
    await cleanupUnusedEventImage(client, `${evilBase}/events/a.webp`, null);
    expect(removed).toEqual([]);
  });

  it("비정규(끝 ?·#, %인코딩, 대문자 호스트, 기본 포트, userinfo, ./ 세그먼트) Storage URL과 미저장 경로는 참조 우회를 막기 위해 거부한다", async () => {
    const nonCanonicalUrls = [
      `${PUBLIC_PREFIX}events/a.webp?x=1`,
      `${PUBLIC_PREFIX}events/a.webp?`,
      `${PUBLIC_PREFIX}events/a.webp#x`,
      `${PUBLIC_PREFIX}events/a.webp#`,
      `${PUBLIC_PREFIX}events/./a.webp`,
      `${PUBLIC_PREFIX}events/%61.webp`,
      "https://PROJECT.SUPABASE.CO/storage/v1/object/public/event-images/events/a.webp",
      "https://project.supabase.co:443/storage/v1/object/public/event-images/events/a.webp",
      "https://u:p@project.supabase.co/storage/v1/object/public/event-images/events/a.webp",
    ];
    for (const url of nonCanonicalUrls) {
      expect(eventImagePathFromPublicUrl(url, SUPABASE_ORIGIN)).toBeNull();
    }
    expect(placeImagePathFromPublicUrl(`${PUBLIC_PREFIX}places/a.webp?x=1`, SUPABASE_ORIGIN)).toBeNull();
    expect(placeImagePathFromPublicUrl(`${PUBLIC_PREFIX}places/./a.webp`, SUPABASE_ORIGIN)).toBeNull();
    expect(homeBannerImagePathFromPublicUrl(`${PUBLIC_PREFIX}banners/a.webp#x`, SUPABASE_ORIGIN)).toBeNull();
    expect(homeBannerImagePathFromPublicUrl(`${PUBLIC_PREFIX}banners/a.webp?`, SUPABASE_ORIGIN)).toBeNull();

    const removed: string[] = [];
    const client = {
      from: () => ({ select: () => ({ eq: async () => ({ count: 0, error: null }) }) }),
      storage: {
        from: () => ({
          getPublicUrl: (path: string) => ({ data: { publicUrl: `${PUBLIC_PREFIX}${path}` } }),
          remove: async (paths: string[]) => {
            removed.push(...paths);
            return { error: null };
          },
        }),
      },
    } as never;
    await removeUnsavedPlaceImage(client, "places/live.webp?x=1");
    await removeUnsavedPlaceImage(client, "places/./live.webp");
    await removeUnsavedHomeBannerImage(client, "banners/live.webp#x");
    await removeUnsavedHomeBannerImage(client, "banners/./live.webp");
    expect(removed).toEqual([]);
  });

  it("잘못된 퍼센트 인코딩이 들어와도 예외를 던지지 않고 null을 돌려준다", () => {
    expect(eventImagePathFromPublicUrl(`${PUBLIC_PREFIX}events/%E0%A4%A.webp`, SUPABASE_ORIGIN)).toBeNull();
    expect(placeImagePathFromPublicUrl(`${PUBLIC_PREFIX}places/%E0%A4%A.webp`, SUPABASE_ORIGIN)).toBeNull();
    expect(homeBannerImagePathFromPublicUrl(`${PUBLIC_PREFIX}banners/%E0%A4%A.webp`, SUPABASE_ORIGIN)).toBeNull();
  });
});

describe("SSRF IPv6 특수 대역 차단", () => {
  it.each([
    "::10.0.0.1",
    "::ffff:0:127.0.0.1",
    "64:ff9b:1::1",
    "2002:7f00:0001::1",
    "2001:0000:4136:e378::1",
    "fec0::1",
  ])("%s는 특수 IPv6 대역으로 차단한다", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });
});

describe("관리자 로그인 오류 문구 통일", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createSessionSupabaseClient.mockResolvedValue({
      auth: { signInWithPassword: mocks.signInWithPassword, signOut: mocks.signOut },
      rpc: mocks.rpc,
    });
    mocks.signOut.mockResolvedValue({ error: null });
  });

  it("비밀번호 오입력과 비관리자 계정에 동일한 오류 문구를 반환해 계정 존재 여부를 노출하지 않는다", async () => {
    const formData = new FormData();
    formData.set("email", "someone@example.com");
    formData.set("password", "correct-password");

    mocks.signInWithPassword.mockResolvedValueOnce({ error: { message: "Invalid login credentials" } });
    const invalidCredResult = await signInAction({ error: null }, formData);

    mocks.signInWithPassword.mockResolvedValueOnce({ error: null });
    mocks.rpc.mockResolvedValueOnce({ data: false, error: null });
    const nonAdminResult = await signInAction({ error: null }, formData);

    expect(nonAdminResult.error).toBe(invalidCredResult.error);
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});

describe("래스터 이미지 시그니처 및 안전한 URL 필터", () => {
  it("JPEG·PNG·WebP 바이트만 판별하고 SVG·GIF·빈 바이트는 null을 돌려준다", async () => {
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#0f766e" } }).png().toBuffer();
    const jpeg = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#0f766e" } }).jpeg().toBuffer();
    const webp = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#0f766e" } }).webp().toBuffer();

    expect(detectRasterImageMime(png)).toBe("image/png");
    expect(detectRasterImageMime(jpeg)).toBe("image/jpeg");
    expect(detectRasterImageMime(webp)).toBe("image/webp");
    expect(detectRasterImageMime(SVG_BYTES)).toBeNull();
    expect(detectRasterImageMime(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(detectRasterImageMime(new Uint8Array())).toBeNull();
  });

  it("toSafeHttpUrl은 http·https만 통과시키고 javascript:·data: 스킴은 null을 돌려준다", () => {
    expect(toSafeHttpUrl("https://sokcho.go.kr/event")).toBe("https://sokcho.go.kr/event");
    expect(toSafeHttpUrl("http://example.com")).toBe("http://example.com");
    expect(toSafeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(toSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(toSafeHttpUrl("")).toBeNull();
    expect(toSafeHttpUrl(null)).toBeNull();
  });
});
