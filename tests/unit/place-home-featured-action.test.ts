import { beforeEach, describe, expect, it, vi } from "vitest";

// 관리자 "홈 노출"은 최대 4곳이다(2026-12-10 사용자 결정). 화면이 다섯 번째 버튼을 막아도 action을 직접 부를 수 있어 서버에서도 막는다.
const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  createSessionSupabaseClient: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("@/lib/auth/admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createSessionSupabaseClient: mocks.createSessionSupabaseClient }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath, updateTag: mocks.updateTag }));

import { setPlaceHomeFeaturedAction } from "@/features/places/admin/actions";

const ID = "3f2b8c1e-5d4a-4e6b-9c7d-0a1b2c3d4e5f";

/** 이 장소를 뺀 "홈 노출" 수를 답하고, 바꾼 값을 기록하는 가짜 Supabase client. */
function createFakeClient(otherFeaturedCount: number, updatedRows = [{ id: ID }]) {
  const updates: { home_featured: boolean }[] = [];
  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({ neq: async () => ({ count: otherFeaturedCount, error: null }) }),
      }),
      update: (payload: { home_featured: boolean }) => {
        updates.push(payload);
        return { eq: () => ({ select: async () => ({ data: updatedRows, error: null }) }) };
      },
    }),
  };
  return { client, updates };
}

describe("setPlaceHomeFeaturedAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ id: ID, email: "admin@example.com" });
  });

  it("다른 곳이 3곳 켜져 있으면 켜고, 홈과 장소 화면을 다시 만든다", async () => {
    const fake = createFakeClient(3);
    mocks.createSessionSupabaseClient.mockResolvedValue(fake.client);

    await expect(setPlaceHomeFeaturedAction({ id: ID, featured: true })).resolves.toEqual({ error: null });
    expect(fake.updates).toEqual([{ home_featured: true }]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("다른 곳이 이미 4곳 켜져 있으면 켜지 않고 하나를 끄라고 안내한다", async () => {
    const fake = createFakeClient(4);
    mocks.createSessionSupabaseClient.mockResolvedValue(fake.client);

    const result = await setPlaceHomeFeaturedAction({ id: ID, featured: true });
    expect(result.error).toContain("4곳까지");
    expect(fake.updates).toEqual([]);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("끄는 것은 몇 곳이 켜져 있어도 된다", async () => {
    const fake = createFakeClient(4);
    mocks.createSessionSupabaseClient.mockResolvedValue(fake.client);

    await expect(setPlaceHomeFeaturedAction({ id: ID, featured: false })).resolves.toEqual({ error: null });
    expect(fake.updates).toEqual([{ home_featured: false }]);
  });

  it("없는 장소면 바꾸지 못했다고 알린다", async () => {
    const fake = createFakeClient(0, []);
    mocks.createSessionSupabaseClient.mockResolvedValue(fake.client);

    const result = await setPlaceHomeFeaturedAction({ id: ID, featured: true });
    expect(result.error).not.toBeNull();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
