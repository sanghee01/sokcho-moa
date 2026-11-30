import { beforeEach, describe, expect, it, vi } from "vitest";

// 가볼만한 곳 저장: 공개된 장소는 행사처럼 네이버(IndexNow)에 새 주소를 알린다(2026-11-30).
// 출시 뒤 8일 동안 네이버가 가볼만한 곳 페이지를 하나도 수집하지 않았는데, 장소 저장은 IndexNow를 부르지 않았다.
const mocks = vi.hoisted(() => ({
  notifyIndexNow: vi.fn(),
}));

class SavedRedirect extends Error {}

vi.mock("@/lib/auth/admin", () => ({ requireAdmin: vi.fn(async () => ({ id: "admin", email: "admin@example.com" })) }));
vi.mock("@/features/places/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/places/cache")>()),
  expirePublicPlaces: vi.fn(),
}));
vi.mock("@/lib/seo/indexnow", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/seo/indexnow")>()),
  notifyIndexNow: mocks.notifyIndexNow,
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (callback: () => unknown) => callback(),
}));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new SavedRedirect();
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createSessionSupabaseClient: async () => {
    const builder = {
      insert: () => builder,
      update: () => builder,
      eq: () => builder,
      select: () => builder,
      single: async () => ({ data: { id: "3f2b8c1e-5d4a-4e6b-9c7d-0a1b2c3d4e5f" }, error: null }),
    };
    return { from: () => builder };
  },
}));

import { savePlaceAction } from "@/features/places/admin/actions";

function placeForm(values: Record<string, string>) {
  const data = new FormData();
  const base = {
    slug: "seorak-waterpia",
    name: "설악워터피아",
    category: "레저",
    latitude: "38.1907",
    longitude: "128.5368",
    activityCategory: "water",
    operationStatus: "open",
  };
  for (const [key, value] of Object.entries({ ...base, ...values })) data.append(key, value);
  return data;
}

async function save(values: Record<string, string>) {
  await expect(savePlaceAction({ error: null }, placeForm(values))).rejects.toBeInstanceOf(SavedRedirect);
}

describe("가볼만한 곳 저장 뒤 검색엔진 알림", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("공개한 장소는 상세·목록·분류 주소를 알린다", async () => {
    await save({ isPublished: "on" });

    expect(mocks.notifyIndexNow).toHaveBeenCalledTimes(1);
    expect(mocks.notifyIndexNow.mock.calls[0][0]).toEqual(
      expect.arrayContaining(["/places/seorak-waterpia", "/places", "/places/category/water"]),
    );
  });

  it("공개하지 않은 장소는 알리지 않는다", async () => {
    await save({});

    expect(mocks.notifyIndexNow).not.toHaveBeenCalled();
  });

  it("분류가 없어 사이트에 보이지 않는 장소는 알리지 않는다", async () => {
    await save({ isPublished: "on", activityCategory: "" });

    expect(mocks.notifyIndexNow).not.toHaveBeenCalled();
  });
});
