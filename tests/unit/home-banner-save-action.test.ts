import { beforeEach, describe, expect, it, vi } from "vitest";

// 배너 순서는 마지막으로 공개한 때(published_at)가 최근인 것부터다(2026-12-09 사용자 결정).
// 비공개였다가 다시 공개하면 앞으로 오고, 공개한 채 고치기만 하면 순서가 바뀌지 않아야 한다(features/banners/admin/actions.ts).
// 이미지를 바꾸면 더는 쓰지 않는 이전 Storage 파일을 지운다(공개 bucket이라 남기면 계속 공개됨).
const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  createSessionSupabaseClient: vi.fn(),
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

class RedirectSignal extends Error {}

vi.mock("@/lib/auth/admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createSessionSupabaseClient: mocks.createSessionSupabaseClient }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath, updateTag: mocks.updateTag }));

import { saveHomeBannerAction } from "@/features/banners/admin/actions";

const ID = "3f2b8c1e-5d4a-4e6b-9c7d-0a1b2c3d4e5f";
const EARLIER_PUBLISHED_AT = "2026-11-01T01:00:00.000Z";
const STORAGE = "https://project.supabase.co/storage/v1/object/public/event-images/";
const OLD_DESKTOP = `${STORAGE}banners/old-desktop.webp`;
const MOBILE = `${STORAGE}banners/mobile.webp`;

interface SavedPayload {
  is_published: boolean;
  published_at: string | null;
  desktop_image_url: string | null;
}

interface ExistingRow {
  is_published: boolean;
  published_at: string | null;
  mobile_image_url: string;
  desktop_image_url: string | null;
}

/** 저장할 행과 지운 Storage 파일을 기록하는 가짜 Supabase client. 다른 배너가 쓰는 이미지는 없다고 답한다. */
function createFakeClient(existing: ExistingRow | null) {
  const saved: { payload: SavedPayload | null; removedPaths: string[] } = { payload: null, removedPaths: [] };
  const savedRow = { maybeSingle: async () => ({ data: { id: ID }, error: null }) };
  const client = {
    from: () => ({
      select: (_columns: string, options?: { head?: boolean }) => ({
        eq: () => (options?.head
          ? Promise.resolve({ count: 0, error: null })
          : { maybeSingle: async () => ({ data: existing, error: null }) }),
      }),
      update: (payload: SavedPayload) => {
        saved.payload = payload;
        return { eq: () => ({ select: () => savedRow }) };
      },
      insert: (payload: SavedPayload) => {
        saved.payload = payload;
        return { select: () => savedRow };
      },
    }),
    storage: {
      from: () => ({
        remove: async (paths: string[]) => {
          saved.removedPaths.push(...paths);
          return { error: null };
        },
      }),
    },
  };
  return { client, saved };
}

function bannerForm({ id, isPublished, desktopImageUrl = "" }: { id?: string; isPublished: boolean; desktopImageUrl?: string }) {
  const data = new FormData();
  if (id !== undefined) data.append("id", id);
  data.append("title", "속초 겨울 바다 축제");
  data.append("linkUrl", "https://example.org/festival");
  data.append("mobileImageUrl", MOBILE);
  data.append("desktopImageUrl", desktopImageUrl);
  if (isPublished) data.append("isPublished", "on");
  return data;
}

function existingRow(values: Partial<ExistingRow>): ExistingRow {
  return { is_published: true, published_at: EARLIER_PUBLISHED_AT, mobile_image_url: MOBILE, desktop_image_url: null, ...values };
}

async function save(existing: ExistingRow | null, formData: FormData) {
  const { client, saved } = createFakeClient(existing);
  mocks.createSessionSupabaseClient.mockResolvedValue(client);
  await expect(saveHomeBannerAction({ error: null }, formData)).rejects.toBeInstanceOf(RedirectSignal);
  return saved;
}

describe("saveHomeBannerAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ email: "admin@example.com" });
    mocks.redirect.mockImplementation(() => {
      throw new RedirectSignal();
    });
  });

  it("새 배너를 공개로 저장하면 지금 시각을 찍어 맨 앞에 온다", async () => {
    const { payload } = await save(null, bannerForm({ isPublished: true }));
    expect(payload?.is_published).toBe(true);
    expect(Date.parse(payload?.published_at ?? "")).toBeGreaterThan(Date.parse(EARLIER_PUBLISHED_AT));
  });

  it("새 배너를 비공개로 저장하면 공개 시각을 비워 둔다", async () => {
    const { payload } = await save(null, bannerForm({ isPublished: false }));
    expect(payload?.published_at).toBeNull();
  });

  it("공개한 배너를 공개한 채 고치면 공개 시각(순서)을 그대로 둔다", async () => {
    const { payload } = await save(existingRow({}), bannerForm({ id: ID, isPublished: true }));
    expect(payload?.published_at).toBe(EARLIER_PUBLISHED_AT);
  });

  it("비공개로 내렸던 배너를 다시 공개하면 지금 시각으로 바꿔 앞으로 보낸다", async () => {
    const { payload } = await save(existingRow({ is_published: false }), bannerForm({ id: ID, isPublished: true }));
    expect(Date.parse(payload?.published_at ?? "")).toBeGreaterThan(Date.parse(EARLIER_PUBLISHED_AT));
  });

  it("PC 이미지를 빼고 저장하면 null로 저장하고 더는 쓰지 않는 이전 파일을 지운다", async () => {
    const { payload, removedPaths } = await save(existingRow({ desktop_image_url: OLD_DESKTOP }), bannerForm({ id: ID, isPublished: true }));
    expect(payload?.desktop_image_url).toBeNull();
    expect(removedPaths).toEqual(["banners/old-desktop.webp"]);
  });

  it("이미지를 바꾸지 않으면 파일을 지우지 않는다", async () => {
    const { removedPaths } = await save(existingRow({ desktop_image_url: OLD_DESKTOP }), bannerForm({ id: ID, isPublished: true, desktopImageUrl: OLD_DESKTOP }));
    expect(removedPaths).toEqual([]);
  });

  it("저장하면 홈 배너 캐시를 비운다", async () => {
    await save(null, bannerForm({ isPublished: true }));
    expect(mocks.updateTag).toHaveBeenCalledWith("public-home-banners");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
  });
});
