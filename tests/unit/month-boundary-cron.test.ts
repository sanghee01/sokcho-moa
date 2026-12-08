import { afterEach, describe, expect, it, vi } from "vitest";

// 달 넘김 크론은 비밀값이 맞을 때만 사이트맵과 월 페이지를 갱신한다.
// 비밀값이 없거나 틀리면 갱신하지 않는다.
const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath, updateTag: mocks.updateTag }));

import { GET } from "@/app/api/cron/month-boundary/route";

const SECRET = "cron-secret-for-unit-test-32chars";

function cronRequest(authorization?: string) {
  return GET(
    new Request("http://localhost:3000/api/cron/month-boundary", {
      headers: authorization ? { authorization } : {},
    }),
  );
}

describe("GET /api/cron/month-boundary", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("비밀값이 없으면 401이고 페이지를 갱신하지 않는다", () => {
    vi.stubEnv("CRON_SECRET", "");

    const response = cronRequest(`Bearer ${SECRET}`);

    expect(response.status).toBe(401);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("비밀값이 틀리면 401이고 페이지를 갱신하지 않는다", () => {
    vi.stubEnv("CRON_SECRET", SECRET);

    const response = cronRequest("Bearer not-the-cron-secret-value-here");

    expect(response.status).toBe(401);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("비밀값이 맞으면 사이트맵과 월 페이지만 갱신한다", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);

    const response = cronRequest(`Bearer ${SECRET}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/months/[month]", "page");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/months/[month]/[category]", "page");
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });
});
