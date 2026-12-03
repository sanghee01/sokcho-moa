import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "b0000000-0000-4000-8000-000000000001";
const TARGET_ID = "c0000000-0000-4000-8000-000000000002";

const mocks = vi.hoisted(() => ({
  getClaims: vi.fn(),
  table: vi.fn(),
  insert: vi.fn(),
  deleteFilters: vi.fn(),
  deleteResult: vi.fn(),
  listResult: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createSessionSupabaseClient: async () => ({
    auth: { getClaims: mocks.getClaims },
    from: (table: string) => {
      mocks.table(table);
      return {
        insert: mocks.insert,
        delete: () => ({
          eq: (firstColumn: string, firstValue: string) => ({
            eq: (secondColumn: string, secondValue: string) => {
              mocks.deleteFilters({ [firstColumn]: firstValue, [secondColumn]: secondValue });
              return mocks.deleteResult();
            },
          }),
        }),
        select: () => ({ eq: () => ({ order: () => mocks.listResult(table) }) }),
      };
    },
  }),
}));

import { GET } from "@/app/api/my/saved/route";
import { setSavedAction } from "@/features/saved/actions";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: USER_ID } }, error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.deleteResult.mockResolvedValue({ error: null });
});

describe("저장·해제", () => {
  it("로그인하지 않았으면 DB에 쓰지 않고 로그인이 필요하다고 알린다", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });

    const result = await setSavedAction({ contentType: "place", id: TARGET_ID, shouldSave: true });

    expect(result).toEqual({ error: null, isSaved: false, isLoginRequired: true });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it.each([
    ["없는 종류", { contentType: "review", id: TARGET_ID, shouldSave: true }],
    ["uuid가 아닌 id", { contentType: "place", id: "1 or 1=1", shouldSave: true }],
    ["빠진 값", { contentType: "place" }],
  ])("%s은 DB에 묻지 않고 실패로 돌려준다", async (_label, input) => {
    const result = await setSavedAction(input);

    expect(result.error).toBeTruthy();
    expect(mocks.getClaims).not.toHaveBeenCalled();
    expect(mocks.table).not.toHaveBeenCalled();
  });

  it("장소를 저장할 때는 세션의 id와 장소 id만 saved_places에 넣는다", async () => {
    // 권한이 칸 단위라 created_at을 함께 보내면 거부된다(42501). user_id는 입력이 아니라 세션에서만 얻는다.
    const result = await setSavedAction({ contentType: "place", id: TARGET_ID, shouldSave: true, userId: "someone-else" });

    expect(result).toEqual({ error: null, isSaved: true, isLoginRequired: false });
    expect(mocks.table).toHaveBeenCalledWith("saved_places");
    expect(mocks.insert).toHaveBeenCalledWith({ user_id: USER_ID, place_id: TARGET_ID });
  });

  it("행사는 saved_events에 넣는다", async () => {
    await setSavedAction({ contentType: "event", id: TARGET_ID, shouldSave: true });

    expect(mocks.table).toHaveBeenCalledWith("saved_events");
    expect(mocks.insert).toHaveBeenCalledWith({ user_id: USER_ID, event_id: TARGET_ID });
  });

  it("이미 저장한 것을 다시 저장해도(23505) 저장된 것으로 본다", async () => {
    mocks.insert.mockResolvedValue({ error: { code: "23505", message: "duplicate key value" } });

    expect(await setSavedAction({ contentType: "place", id: TARGET_ID, shouldSave: true })).toMatchObject({ error: null, isSaved: true });
  });

  it("없는 장소·행사면(23503) 실패로 알리고 DB 오류 원문은 보이지 않는다", async () => {
    mocks.insert.mockResolvedValue({ error: { code: "23503", message: 'violates foreign key constraint "saved_places_place_id_fkey"' } });

    const result = await setSavedAction({ contentType: "place", id: TARGET_ID, shouldSave: true });

    expect(result.error).toBeTruthy();
    expect(result.error).not.toContain("saved_places");
  });

  it("해제는 내 행 가운데 그 대상만 지운다", async () => {
    const result = await setSavedAction({ contentType: "event", id: TARGET_ID, shouldSave: false });

    expect(result).toEqual({ error: null, isSaved: false, isLoginRequired: false });
    expect(mocks.table).toHaveBeenCalledWith("saved_events");
    expect(mocks.deleteFilters).toHaveBeenCalledWith({ user_id: USER_ID, event_id: TARGET_ID });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("해제가 실패하면 저장된 채로 두고 실패를 알린다", async () => {
    mocks.deleteResult.mockResolvedValue({ error: { code: "57014", message: "canceling statement due to statement timeout" } });

    const result = await setSavedAction({ contentType: "place", id: TARGET_ID, shouldSave: false });

    expect(result.error).toBeTruthy();
    expect(result.error).not.toContain("statement");
  });

  it("저장 목록 화면이 바뀐 내용을 다시 받게 한다", async () => {
    await setSavedAction({ contentType: "place", id: TARGET_ID, shouldSave: true });

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/my");
  });
});

describe("내 상태 조회(GET /api/my/saved)", () => {
  it("로그인하지 않았으면 DB에 묻지 않고 빈 상태를 준다", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });

    const response = await GET();

    expect(await response.json()).toEqual({ isSignedIn: false, placeIds: [], eventIds: [] });
    expect(mocks.table).not.toHaveBeenCalled();
  });

  it("로그인했으면 저장한 장소·행사 id를 주고, 개인 응답이라 어디에도 저장하지 못하게 한다", async () => {
    mocks.listResult.mockImplementation(async (table: string) => (
      table === "saved_places"
        ? { data: [{ place_id: "p1" }, { place_id: "p2" }], error: null }
        : { data: [{ event_id: "e1" }], error: null }
    ));

    const response = await GET();

    expect(await response.json()).toEqual({ isSignedIn: true, placeIds: ["p1", "p2"], eventIds: ["e1"] });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("조회가 실패하면 500으로 답하고 DB 오류 원문은 보내지 않는다", async () => {
    mocks.listResult.mockResolvedValue({ data: null, error: { message: "permission denied for table saved_places" } });

    const response = await GET();

    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("saved_places");
  });
});
