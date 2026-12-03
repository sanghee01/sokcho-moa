import { describe, expect, it } from "vitest";
import { formatAuthAnalyticsEvent, readAuthAnalyticsEvent } from "@/lib/analytics/auth-event";

describe("로그인·가입 이벤트 쿠키", () => {
  it("서버가 적은 값을 브라우저가 그대로 읽는다", () => {
    const cookie = `_ga=GA1.1.1; auth-event=${formatAuthAnalyticsEvent("sign_up", "kakao")}; theme=light`;
    expect(readAuthAnalyticsEvent(cookie)).toEqual({ name: "sign_up", method: "kakao" });
    expect(readAuthAnalyticsEvent(`auth-event=${formatAuthAnalyticsEvent("login", "google")}`)).toEqual({ name: "login", method: "google" });
  });

  it("쿠키가 없으면 null이다", () => {
    expect(readAuthAnalyticsEvent("_ga=GA1.1.1")).toBeNull();
    expect(readAuthAnalyticsEvent("")).toBeNull();
  });

  it("정해 둔 이벤트·수단이 아니면 버린다(쿠키는 방문자가 바꿀 수 있다)", () => {
    expect(readAuthAnalyticsEvent("auth-event=purchase.kakao")).toBeNull();
    expect(readAuthAnalyticsEvent("auth-event=login.github")).toBeNull();
    expect(readAuthAnalyticsEvent("auth-event=login")).toBeNull();
    expect(readAuthAnalyticsEvent("my-auth-event=login.kakao")).toBeNull();
  });
});
