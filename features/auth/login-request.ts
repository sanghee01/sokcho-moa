import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import { parseReturnPath } from "@/features/auth/model/return-path";
import { detectInAppBrowser } from "@/lib/analytics/acquisition";

const loginSearchParamsSchema = z.object({
  next: z.string().optional().catch(undefined),
  error: z.string().optional().catch(undefined),
});

export interface LoginRequest {
  returnPath: string;
  hasError: boolean;
  isInAppBrowser: boolean;
}

/** 로그인 안내를 그리는 화면(/login, /my 아래)이 주소와 요청에서 읽는 값. 주소의 값은 방문자가 바꿀 수 있어 검증한 뒤 쓴다. */
export async function readLoginRequest(searchParams: Record<string, string | string[] | undefined>, fallbackReturnPath?: string): Promise<LoginRequest> {
  const parsed = loginSearchParamsSchema.parse(searchParams);
  const userAgent = (await headers()).get("user-agent") ?? "";
  return {
    returnPath: parsed.next === undefined && fallbackReturnPath !== undefined ? fallbackReturnPath : parseReturnPath(parsed.next),
    hasError: parsed.error !== undefined,
    isInAppBrowser: detectInAppBrowser(userAgent) !== null,
  };
}
