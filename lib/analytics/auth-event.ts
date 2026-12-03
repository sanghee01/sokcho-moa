import { z } from "zod";

// 로그인·가입은 서버(app/auth/callback)에서 끝나고 바로 다른 화면으로 넘어가서, 브라우저의 GA가 알 길이 없다.
// 서버가 짧게 사는 쿠키에 "무슨 일이 있었는지"만 적어 두면, 도착한 화면의 AnalyticsRuntime이 읽어 보내고 지운다(2026-12-03).
// 계정을 알아볼 값은 담지 않는다. 브라우저 스크립트가 읽어야 해서 httpOnly가 아니다.
export const AUTH_ANALYTICS_COOKIE_NAME = "auth-event";
export const AUTH_ANALYTICS_COOKIE_MAX_AGE_SECONDS = 60;

const authAnalyticsEventSchema = z.object({
  name: z.enum(["login", "sign_up"]),
  method: z.enum(["kakao", "google"]),
});

export type AuthAnalyticsEvent = z.infer<typeof authAnalyticsEventSchema>;

export function formatAuthAnalyticsEvent(name: AuthAnalyticsEvent["name"], method: AuthAnalyticsEvent["method"]) {
  return `${name}.${method}`;
}

/** document.cookie에서 로그인·가입 표시를 읽는다. 쿠키는 방문자가 바꿀 수 있어 정해 둔 값만 받는다. */
export function readAuthAnalyticsEvent(cookieHeader: string): AuthAnalyticsEvent | null {
  const prefix = `${AUTH_ANALYTICS_COOKIE_NAME}=`;
  const value = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length);
  if (value === undefined) return null;
  const [name, method, ...rest] = value.split(".");
  if (rest.length > 0) return null;
  const parsed = authAnalyticsEventSchema.safeParse({ name, method });
  return parsed.success ? parsed.data : null;
}
