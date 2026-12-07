import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSessionSupabaseClient: vi.fn(),
}));

class SavedRedirect extends Error {
  url: string;
  constructor(url: string) {
    super("NEXT_REDIRECT");
    this.url = url;
  }
}

vi.mock("@/lib/auth/admin", () => ({ requireAdmin: vi.fn(async () => ({ id: "admin", email: "admin@example.com" })) }));
vi.mock("@/lib/supabase/server", () => ({ createSessionSupabaseClient: mocks.createSessionSupabaseClient }));
vi.mock("@/features/places/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/places/cache")>()),
  expirePublicPlaces: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new SavedRedirect(url);
  },
}));

import { deletePlaceAction, savePlaceAction } from "@/features/places/admin/actions";
import { PlaceImageOptimizationError, optimizePlaceImage } from "@/features/places/admin/image/optimize";
import { PLACE_IMAGE_MAX_BYTES, validatePlaceImage } from "@/features/places/admin/image/rules";
import {
  cleanupUnusedPlaceImage,
  placeImagePathFromPublicUrl,
  uploadPlaceImageBuffer,
} from "@/features/places/admin/image/storage";
import { createPlaceImageThumbnail } from "@/features/places/admin/image/thumbnail";
import { getPlaceImageThumbnailPath } from "@/features/places/model/place-photo";

const BASE = "http://127.0.0.1:54321/storage/v1/object/public/event-images";
const PLACE_ID = "3f2b8c1e-5d4a-4e6b-9c7d-0a1b2c3d4e5f";

function createSourceImage(width: number, height: number, format: "png" | "webp" = "png") {
  const image = sharp({ create: { width, height, channels: 3, background: "#0f766e" } });
  return format === "png" ? image.png().toBuffer() : image.webp().toBuffer();
}

function fakeStorageClient({ failingPath }: { failingPath?: (path: string) => boolean } = {}) {
  const uploads: Array<{ path: string; body: Uint8Array }> = [];
  const removed: string[] = [];
  const client = {
    storage: {
      from: () => ({
        upload: async (path: string, body: Uint8Array) => {
          if (failingPath?.(path)) return { error: { message: "upload failed" } };
          uploads.push({ path, body });
          return { error: null };
        },
        remove: async (paths: string[]) => {
          removed.push(...paths);
          return { error: null };
        },
        getPublicUrl: (path: string) => ({ data: { publicUrl: `${BASE}/${path}` } }),
      }),
    },
  } as never;
  return { client, uploads, removed };
}

describe("장소 대표 사진 검증", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("3MB 이하 %s 이미지를 허용한다", (type) => {
    expect(validatePlaceImage({ type, size: PLACE_IMAGE_MAX_BYTES })).toBeNull();
  });

  it("지원하지 않는 형식을 선택 단계에서 거절한다", () => {
    expect(validatePlaceImage({ type: "image/gif", size: 1024 })).toContain("JPG, PNG, WebP");
  });

  it("3MB를 초과한 이미지의 실제 용량을 안내한다", () => {
    expect(validatePlaceImage({ type: "image/png", size: 3.5 * 1024 * 1024 })).toContain("3.5MB");
  });
});

describe("장소 상세용(3:2 WebP) 및 목록 썸네일(240x240 WebP) 변환", () => {
  it("큰 가로·세로 원본을 1200x800(3:2) WebP로 최적화한다", async () => {
    const landscape = await optimizePlaceImage(await createSourceImage(2_400, 1_800));
    const landscapeMeta = await sharp(landscape).metadata();
    expect(landscapeMeta.format).toBe("webp");
    expect(landscapeMeta.width).toBe(1_200);
    expect(landscapeMeta.height).toBe(800);

    const portrait = await optimizePlaceImage(await createSourceImage(1_500, 2_000));
    const portraitMeta = await sharp(portrait).metadata();
    expect(portraitMeta.width).toBe(1_200);
    expect(portraitMeta.height).toBe(800);
  });

  it("작은 원본은 확대하지 않고 3:2 비율로 자른다", async () => {
    const square = await optimizePlaceImage(await createSourceImage(600, 600));
    const squareMeta = await sharp(square).metadata();
    expect(squareMeta.width).toBe(600);
    expect(squareMeta.height).toBe(400);

    const panoramic = await optimizePlaceImage(await createSourceImage(2_400, 600));
    const panoramicMeta = await sharp(panoramic).metadata();
    expect(panoramicMeta.width).toBe(900);
    expect(panoramicMeta.height).toBe(600);
  });

  it("목록 썸네일은 240x240 정사각 WebP로 만든다", async () => {
    const thumbnail = await createPlaceImageThumbnail(await createSourceImage(1_600, 900));
    const metadata = await sharp(thumbnail).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(240);
    expect(metadata.height).toBe(240);
  });

  it("이미지가 아닌 입력은 안내 가능한 오류로 거절한다", async () => {
    await expect(optimizePlaceImage(new TextEncoder().encode("not an image")))
      .rejects.toBeInstanceOf(PlaceImageOptimizationError);
  });
});

describe("장소 사진 Storage 업로드·정리", () => {
  it("상세용 이미지와 함께 240x240 썸네일을 places/ 경로에 저장한다", async () => {
    const { client, uploads } = fakeStorageClient();
    const source = await createSourceImage(1_500, 1_000, "webp");
    const result = await uploadPlaceImageBuffer(client, await optimizePlaceImage(source), source);

    expect(result.error).toBeNull();
    expect(result.image?.path).toMatch(/^places\/.+\.webp$/);
    const thumbnailPath = getPlaceImageThumbnailPath(result.image?.path ?? "");
    expect(uploads.map(({ path }) => path)).toEqual([result.image?.path, thumbnailPath]);

    const detailMeta = await sharp(uploads[0].body).metadata();
    const thumbMeta = await sharp(uploads[1].body).metadata();
    expect({ width: detailMeta.width, height: detailMeta.height }).toEqual({ width: 1_200, height: 800 });
    expect({ width: thumbMeta.width, height: thumbMeta.height }).toEqual({ width: 240, height: 240 });
  });

  it("썸네일 저장이 실패하면 먼저 올린 상세 이미지도 함께 지워 깨진 썸네일이 남지 않는다", async () => {
    const { client, removed } = fakeStorageClient({ failingPath: (path) => path.endsWith("-thumb.webp") });
    const result = await uploadPlaceImageBuffer(client, await createSourceImage(600, 400, "webp"));

    expect(result.image).toBeNull();
    expect(result.error).toBeTruthy();
    expect(removed).toHaveLength(2);
    expect(removed[0]).toMatch(/^places\/.+\.webp$/);
    expect(removed[1]).toMatch(/^places\/.+-thumb\.webp$/);
  });

  it("공개 URL에서 places/ 경로만 꺼내고 정적 파일·행사 포스터·외부 URL은 건너뛴다", () => {
    expect(placeImagePathFromPublicUrl(`${BASE}/places/a.webp`)).toBe("places/a.webp");
    expect(placeImagePathFromPublicUrl("/places/expo-tower.webp")).toBeNull();
    expect(placeImagePathFromPublicUrl(`${BASE}/events/a.webp`)).toBeNull();
    expect(placeImagePathFromPublicUrl(`${BASE}/places/../events/a.webp`)).toBeNull();
    expect(placeImagePathFromPublicUrl("https://example.com/photo.jpg")).toBeNull();
    expect(placeImagePathFromPublicUrl(null)).toBeNull();
  });

  it("사진을 바꾸거나 지우면 더 이상 쓰이지 않는 이전 Storage 원본과 썸네일을 함께 지운다", async () => {
    const removed: string[] = [];
    let referenceCount = 0;
    const query = {
      select: () => query,
      eq: async () => ({ count: referenceCount, error: null }),
    };
    const client = {
      from: () => query,
      storage: {
        from: () => ({
          remove: async (paths: string[]) => {
            removed.push(...paths);
            return { error: null };
          },
        }),
      },
    } as never;

    await cleanupUnusedPlaceImage(client, `${BASE}/places/old.webp`, `${BASE}/places/new.webp`);
    await cleanupUnusedPlaceImage(client, `${BASE}/places/cleared.webp`, null);
    await cleanupUnusedPlaceImage(client, "/places/expo-tower.webp", null);
    await cleanupUnusedPlaceImage(client, `${BASE}/places/same.webp`, `${BASE}/places/same.webp`);
    referenceCount = 1;
    await cleanupUnusedPlaceImage(client, `${BASE}/places/shared.webp`, null);

    expect(removed).toEqual([
      "places/old.webp",
      "places/old-thumb.webp",
      "places/cleared.webp",
      "places/cleared-thumb.webp",
    ]);
  });
});

describe("savePlaceAction·deletePlaceAction 사진 처리", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function basePlaceForm(extra: Record<string, string | File> = {}) {
    const data = new FormData();
    const values: Record<string, string | File> = {
      slug: "expo-tower",
      name: "속초 엑스포타워",
      category: "전망대",
      latitude: "38.19",
      longitude: "128.59",
      operationStatus: "open",
      ...extra,
    };
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  }

  it("파일을 선택한 채 출처 문구 없이 저장하면 Storage에 올리기 전에 거부한다", async () => {
    const pngBytes = await createSourceImage(300, 200);
    const file = new File([new Uint8Array(pngBytes)], "tower.png", { type: "image/png" });
    const result = await savePlaceAction({ error: null }, basePlaceForm({ image: file }));

    expect(result.error).toContain("출처 문구");
    expect(mocks.createSessionSupabaseClient).not.toHaveBeenCalled();
  });

  it("명소를 수정해 Storage 사진을 바꾸면 이전 Storage 사진과 썸네일을 정리한다", async () => {
    const removed: string[] = [];
    const oldUrl = `${BASE}/places/old.webp`;
    const newUrl = `${BASE}/places/new.webp`;

    mocks.createSessionSupabaseClient.mockResolvedValue({
      from: () => {
        const builder = {
          select: (_columns?: string, options?: { head?: boolean }) => {
            if (options?.head) {
              return { eq: async () => ({ count: 0, error: null }) };
            }
            return builder;
          },
          update: () => builder,
          eq: () => builder,
          maybeSingle: async () => ({ data: { image_url: oldUrl }, error: null }),
          single: async () => ({ data: { id: PLACE_ID }, error: null }),
        };
        return builder;
      },
      storage: {
        from: () => ({
          remove: async (paths: string[]) => {
            removed.push(...paths);
            return { error: null };
          },
        }),
      },
    });

    await expect(savePlaceAction({ error: null }, basePlaceForm({
      id: PLACE_ID,
      uploadedImageUrl: newUrl,
      imageCredit: "사진: 속초시청, 공공누리 제1유형",
    }))).rejects.toBeInstanceOf(SavedRedirect);

    expect(removed).toEqual(["places/old.webp", "places/old-thumb.webp"]);
  });

  it("명소를 삭제하면 연결된 Storage 사진과 썸네일도 정리한다", async () => {
    const removed: string[] = [];
    const oldUrl = `${BASE}/places/deleted.webp`;

    mocks.createSessionSupabaseClient.mockResolvedValue({
      from: () => ({
        delete: () => ({
          eq: () => ({
            select: async () => ({ data: [{ id: PLACE_ID, image_url: oldUrl }], error: null }),
          }),
        }),
        select: () => ({
          eq: async () => ({ count: 0, error: null }),
        }),
      }),
      storage: {
        from: () => ({
          remove: async (paths: string[]) => {
            removed.push(...paths);
            return { error: null };
          },
        }),
      },
    });

    const data = new FormData();
    data.set("id", PLACE_ID);
    data.set("confirmation", "delete");

    await expect(deletePlaceAction({ error: null }, data)).rejects.toBeInstanceOf(SavedRedirect);
    expect(removed).toEqual(["places/deleted.webp", "places/deleted-thumb.webp"]);
  });
});
