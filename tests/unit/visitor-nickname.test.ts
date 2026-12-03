import { describe, expect, it } from "vitest";
import { suggestNickname } from "@/features/auth/model/nickname";
import { nicknameSchema } from "@/features/auth/schemas";

function parse(value: string) {
  return nicknameSchema.safeParse(value);
}

describe("닉네임 규칙(DB 제약 profiles_nickname_format·not_reserved와 같아야 한다)", () => {
  it.each(["속초", "바다12", "Sokcho2026", "가나다라마바사아자차카타"])("%s는 받는다", (value) => {
    expect(parse(value).success).toBe(true);
  });

  it.each([
    ["한 글자", "속"],
    ["13자", "가나다라마바사아자차카타파"],
    ["공백", "속초 바다"],
    ["기호", "속초_바다"],
    ["자음·모음 낱자", "ㅋㅋㅋ"],
    ["이모지", "속초🌊"],
  ])("%s는 받지 않는다", (_label, value) => {
    expect(parse(value).success).toBe(false);
  });

  it.each(["관리자", "속초운영자1", "속초모아팬", "Admin", "badminton"])("운영자를 사칭하는 낱말이 든 %s는 받지 않는다", (value) => {
    expect(parse(value).success).toBe(false);
  });

  it("앞뒤 공백을 떼고 받는다", () => {
    expect(parse("  속초바다  ")).toMatchObject({ success: true, data: "속초바다" });
  });

  it("맥에서 풀어 쓴 한글(NFD)은 완성형(NFC)으로 바꿔 받는다", () => {
    const decomposed = "속초".normalize("NFD");
    expect(decomposed).not.toBe("속초");
    expect(parse(decomposed)).toMatchObject({ success: true, data: "속초" });
  });
});

describe("추천 닉네임", () => {
  it("난수가 어떤 값이어도 닉네임 규칙을 지킨다", () => {
    for (const value of [0, 0.123, 0.5, 0.87, 0.999999]) {
      const nickname = suggestNickname(() => value);
      expect(parse(nickname), nickname).toMatchObject({ success: true, data: nickname });
    }
  });
});
