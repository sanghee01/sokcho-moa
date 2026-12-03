import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ adminKey: "test-admin-key" as string | undefined }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env.server", () => ({ getKakaoAdminKey: () => mocks.adminKey }));

import { unlinkKakaoUser } from "@/features/auth/kakao-unlink";

const fetchMock = vi.fn();

function kakaoResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  mocks.adminKey = "test-admin-key";
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("카카오 연결 끊기", () => {
  it("Admin 키와 카카오 회원번호로 연결 끊기를 요청한다", async () => {
    fetchMock.mockResolvedValue(kakaoResponse(200, { id: 4000000001 }));

    expect(await unlinkKakaoUser("4000000001")).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://kapi.kakao.com/v1/user/unlink");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBe("KakaoAK test-admin-key");
    expect(String(init.body)).toBe("target_id_type=user_id&target_id=4000000001");
  });

  it("이미 연결이 끊긴 회원(-101)은 끊긴 것으로 본다(다시 시도한 탈퇴가 막히지 않게)", async () => {
    fetchMock.mockResolvedValue(kakaoResponse(400, { code: -101, msg: "NotRegisteredUserException" }));

    expect(await unlinkKakaoUser("4000000001")).toBe(true);
  });

  it("그 밖의 오류 응답은 실패다", async () => {
    fetchMock.mockResolvedValue(kakaoResponse(401, { code: -401, msg: "InvalidTokenException" }));

    expect(await unlinkKakaoUser("4000000001")).toBe(false);
  });

  it("카카오에 닿지 못하면 실패다", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));

    expect(await unlinkKakaoUser("4000000001")).toBe(false);
  });

  it("Admin 키가 없으면 요청하지 않고 실패다", async () => {
    mocks.adminKey = undefined;

    expect(await unlinkKakaoUser("4000000001")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
