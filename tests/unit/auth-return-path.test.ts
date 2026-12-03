import { describe, expect, it } from "vitest";
import { parseReturnPath } from "@/features/auth/model/return-path";

describe("로그인 뒤 돌아갈 주소", () => {
  it.each([
    "/events/demo-sea-family-festival",
    "/places/seorak-waterpia?from=map",
    "/search?q=%EC%86%8D%EC%B4%88&type=events",
    "/my/nickname",
  ])("사이트 안 경로 %s는 그대로 쓴다", (value) => {
    expect(parseReturnPath(value)).toBe(value);
  });

  it.each([
    ["없음", undefined],
    ["빈 값", ""],
    ["다른 사이트", "https://evil.example/steal"],
    ["프로토콜 생략 주소", "//evil.example"],
    ["역슬래시로 속인 주소", "/\\evil.example"],
    ["상대 경로", "events/1"],
    ["스크립트 주소", "javascript:alert(1)"],
    ["줄바꿈이 낀 주소", "/events\n//evil.example"],
    ["너무 긴 주소", `/${"a".repeat(2100)}`],
  ])("%s이면 홈으로 보낸다", (_label, value) => {
    expect(parseReturnPath(value)).toBe("/");
  });

  // 로그인 화면이나 callback으로 돌려보내면 로그인한 사람이 로그인 화면을 다시 보거나 빙빙 돈다.
  it.each(["/login", "/login?next=%2Fmy", "/auth/callback?code=abc", "/admin/login"])("로그인 경로 %s로는 돌려보내지 않는다", (value) => {
    expect(parseReturnPath(value)).toBe("/");
  });
});
