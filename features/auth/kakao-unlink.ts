import "server-only";
import { z } from "zod";
import { getKakaoAdminKey } from "@/lib/env.server";

const KAKAO_UNLINK_URL = "https://kapi.kakao.com/v1/user/unlink";
const KAKAO_UNLINK_TIMEOUT_MS = 5000;
// 카카오에 이 앱과 연결된 회원이 아니라는 응답. 이미 끊겼다는 뜻이다.
const KAKAO_NOT_REGISTERED_CODE = -101;

const kakaoErrorSchema = z.object({ code: z.number() });

/**
 * 카카오 계정과 속초모아 앱의 연결을 끊는다(탈퇴). 카카오는 서비스에서 탈퇴하면 연결도 끊으라고 안내한다.
 * 탈퇴하는 순간에는 방문자의 카카오 token이 우리에게 없어서, 앱 Admin 키와 카카오 회원번호로 요청한다.
 * 끊겼으면(이미 끊겨 있던 경우 포함) true다. 이미 끊긴 회원을 실패로 보면, 연결만 끊기고 계정 삭제가 실패한 사람이 다시 탈퇴할 수 없다.
 */
export async function unlinkKakaoUser(kakaoUserId: string) {
  const adminKey = getKakaoAdminKey();
  if (!adminKey) {
    console.error("Kakao unlink skipped: KAKAO_ADMIN_KEY is not set");
    return false;
  }

  try {
    const response = await fetch(KAKAO_UNLINK_URL, {
      method: "POST",
      headers: { Authorization: `KakaoAK ${adminKey}`, "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: new URLSearchParams({ target_id_type: "user_id", target_id: kakaoUserId }).toString(),
      signal: AbortSignal.timeout(KAKAO_UNLINK_TIMEOUT_MS),
      cache: "no-store",
    });
    if (response.ok) return true;

    const parsed = kakaoErrorSchema.safeParse(await response.json().catch(() => null));
    if (parsed.success && parsed.data.code === KAKAO_NOT_REGISTERED_CODE) return true;
    console.error("Kakao unlink failed", response.status, parsed.success ? parsed.data.code : "unknown");
    return false;
  } catch (error) {
    console.error("Kakao unlink request failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
