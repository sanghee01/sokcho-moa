import { describe, expect, it } from "vitest";
import { eventCandidateSchema } from "@/features/events/admin/candidate/schema";

const candidate = {
  title: "확인된 행사",
  summary: null,
  description: null,
  category: "education" as const,
  audiences: ["youth"] as const,
  eventStartAt: "2026-08-01T10:00:00+09:00",
  eventEndAt: null,
  operatingHours: null,
  applicationStartAt: null,
  applicationEndAt: null,
  locationName: null,
  address: null,
  latitude: null,
  longitude: null,
  priceText: null,
  isFree: null,
  organizer: null,
  contact: null,
  officialUrl: null,
  applicationUrl: null,
  imageUrl: null,
  sourceName: "공식 출처",
  sourceUrl: "https://example.com/event",
};

describe("eventCandidateSchema", () => {
  it("확인할 수 없는 값을 null로 둔 후보를 허용한다", () => {
    expect(eventCandidateSchema.safeParse(candidate).success).toBe(true);
  });

  it("잘못된 URL과 추측 범위를 벗어난 좌표를 거부한다", () => {
    const result = eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "not-a-url", latitude: 120 });
    expect(result.success).toBe(false);
  });

  // 허용 프로토콜 전체 목록은 url.test.ts가 원본이다. 여기서는 모든 링크 필드가 그 경계를 쓰는지만 확인한다.
  it.each(["sourceUrl", "officialUrl", "applicationUrl", "imageUrl"])("후보의 %s에 javascript: URL을 넣으면 거부한다", (field) => {
    expect(eventCandidateSchema.safeParse({ ...candidate, [field]: "javascript:alert(1)" }).success).toBe(false);
  });

  it("기관 대표 홈을 행사 원문으로 허용하지 않는다", () => {
    const result = eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "https://www.sokcho.go.kr/sc/portal" });
    expect(result.success).toBe(false);
  });

  it("검증된 HTTP 전용 공식·준공식 기관의 행사 상세 URL만 예외 허용하고 대표 홈·목록·미검증 HTTP·이중 슬래시·공백 식별자는 거부한다", () => {
    expect(eventCandidateSchema.safeParse({
      ...candidate,
      sourceName: "속초시자원봉사센터",
      sourceUrl: "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
    }).success).toBe(true);
    expect(eventCandidateSchema.safeParse({
      ...candidate,
      sourceName: "속초시체육회",
      sourceUrl: "http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452",
    }).success).toBe(true);
    expect(eventCandidateSchema.safeParse({
      ...candidate,
      sourceName: "속초시사회복지협의회",
      sourceUrl: "http://www.happysokcho.org/bbs/board.php?bo_table=notice&wr_id=10",
    }).success).toBe(true);
    expect(eventCandidateSchema.safeParse({
      ...candidate,
      sourceName: "속초시지속가능발전협의회",
      sourceUrl: "http://www.sokcho21.kr/bbs/board.php?bo_table=notice&wr_id=10",
    }).success).toBe(true);
    expect(eventCandidateSchema.safeParse({
      ...candidate,
      sourceName: "속초문화관광재단",
      sourceUrl: "https://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431",
    }).success).toBe(true);

    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://www.sc1365.or.kr/" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://www.sc1365.or.kr/Programs/User/community/notice/index.asp" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://www.sokchosports.com/bbs/board.php?bo_table=notice" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://www.sc1365.or.kr//programs/user/community/notice/readnum.asp?idx=1307" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://www.sokchosports.com/bbs//board.php?bo_table=notice&wr_id=452" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=%20" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=+" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://example.com/events/2026?articleSeq=1" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, sourceUrl: "http://sc1365.or.kr@evil.com/programs/user/community/notice/readnum.asp?idx=1307" }).success).toBe(false);
  });

  it("DB 저장 규칙에 걸리는 후보(종료만 있음, 신청 순서 역전, 좌표 한쪽만)를 거부한다", () => {
    expect(eventCandidateSchema.safeParse({ ...candidate, eventStartAt: null, eventEndAt: "2026-08-01T12:00:00+09:00" }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({
      ...candidate,
      applicationStartAt: "2026-07-20T00:00:00+09:00",
      applicationEndAt: "2026-07-10T00:00:00+09:00",
    }).success).toBe(false);
    expect(eventCandidateSchema.safeParse({ ...candidate, latitude: 38.2, longitude: null }).success).toBe(false);
  });
});
