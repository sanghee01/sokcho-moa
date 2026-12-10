import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 저장 전에 다른 파일로 다시 올리면 앞서 올린 파일을 지운다. 다만 그 파일을 이미 저장한 장소가 쓰고 있으면 지우지 않는다.
// 배너에서 같은 문제를 고친 뒤(2026-12-09 리뷰) 장소 사진 업로드도 같은지 확인한다(2026-12-10).
const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  createSessionSupabaseClient: vi.fn(),
}));

vi.mock("@/lib/auth/admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createSessionSupabaseClient: mocks.createSessionSupabaseClient }));

import { uploadPlaceImageAction } from "@/features/places/admin/image/actions";
import type { PlaceImageUploadState } from "@/features/places/admin/image/upload-state";

const PUBLIC_PREFIX = "https://project.supabase.co/storage/v1/object/public/event-images/";
const PREVIOUS_PATH = "places/previous.webp";
const PREVIOUS_THUMBNAIL_PATH = "places/previous-thumb.webp";

const initialState: PlaceImageUploadState = {
  error: null,
  publicUrl: null,
  uploadedPath: null,
  selectionToken: null,
  fileName: null,
};

/** 올린 파일과 지운 파일을 기록하는 가짜 Supabase client. referencedUrls에 있는 URL은 장소가 쓰는 것으로 답한다. */
function createFakeClient(referencedUrls: string[]) {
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

async function uploadForm() {
  const png = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#0f766e" } }).png().toBuffer();
  const data = new FormData();
  data.append("image", new File([new Uint8Array(png)], "place.png", { type: "image/png" }));
  data.append("imageSelectionToken", "selection-1");
  data.append("previousUploadedImagePath", PREVIOUS_PATH);
  return data;
}

async function upload(referencedUrls: string[]) {
  const { client, removedPaths } = createFakeClient(referencedUrls);
  mocks.createSessionSupabaseClient.mockResolvedValue(client);
  const state = await uploadPlaceImageAction(initialState, await uploadForm());
  return { state, removedPaths };
}

describe("uploadPlaceImageAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ email: "admin@example.com" });
  });

  it("저장하지 않은 채 다시 올리면 앞서 올린 파일과 썸네일을 지운다", async () => {
    const { state, removedPaths } = await upload([]);
    expect(state.error).toBeNull();
    expect(removedPaths).toEqual([PREVIOUS_PATH, PREVIOUS_THUMBNAIL_PATH]);
  });

  it("앞서 올린 파일을 이미 저장한 장소가 쓰고 있으면 지우지 않는다", async () => {
    const { state, removedPaths } = await upload([`${PUBLIC_PREFIX}${PREVIOUS_PATH}`]);
    expect(state.error).toBeNull();
    expect(removedPaths).toEqual([]);
  });
});
