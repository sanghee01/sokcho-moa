import { describe, expect, it } from "vitest";
import {
  canonicalizeSourceUrl,
  extractSourceExternalId,
  isAllowedEventSourceUrl,
  isLikelyEventDetailUrl,
} from "@/features/events/model/source-url";

describe("공식 원문 URL", () => {
  it("브라우저가 같은 주소로 해석하는 원문 URL을 저장 전에 표준화한다", () => {
    expect(canonicalizeSourceUrl("https://éxample.com:0443/a/../event?eventSeq=%37%37"))
      .toBe("https://xn--xample-9ua.com/event?eventSeq=77");
    expect(canonicalizeSourceUrl("https:\\\\example.com\\a\\..\\event"))
      .toBe("https://example.com/event");
  });

  it("알려진 쿼리·경로·공식 파일에서 외부 식별자를 추출한다", () => {
    expect(extractSourceExternalId("https://sokcho.go.kr/sc/event/program?eventSeq=669")).toBe("669");
    expect(extractSourceExternalId("https://www.sokcho.go.kr/ct/tour/attraction?contentSeq=168")).toBe("168");
    expect(extractSourceExternalId("https://library.sokcho.go.kr/sokcho/menu/259/board/51/post/1079")).toBe("1079");
    expect(extractSourceExternalId("https://www.sokcho.go.kr/upload/popupzone/event-poster.jpg")).toBe("event-poster.jpg");
    expect(extractSourceExternalId("http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307")).toBe("1307");
    expect(extractSourceExternalId("http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452")).toBe("452");
  });

  it.each([
    ["EDUNO", "education-101"],
    ["Idx", "festival-202"],
    ["NTT_ID", "notice-303"],
    ["destID", "destination-404"],
    ["wr_id", "board-505"],
  ])("현재 수집 주소의 %s 식별자를 대소문자와 무관하게 추출한다", (key, id) => {
    expect(extractSourceExternalId(`https://events.example.com/detail?${key}=${id}`)).toBe(id);
  });

  it("속초시청은 감사된 상세 쿼리와 공식 팝업 이미지만 허용한다", () => {
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/sc/portal")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/sc/event/program")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/sc/portal?eventSeq=669")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/sc/event/program?eventSeq=669")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/ct/museum/archives/notice/news?articleSeq=817624")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/sc/portal/sokchonews/notice?articleSeq=817294")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/sc/portal/sokchonews/pressrelease?articleSeq=817391")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/ct/tour/tour_guide/news?articleSeq=817450")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/ct/tour/attraction?contentSeq=168")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/ct/tour/attraction")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokcho.go.kr/ct/culture/events/schedule")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/sc/upload/popupzone/PPSTPT01/event-poster.jpg")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/upload/popupzone/event-poster.jpg")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokcho.go.kr/upload/notice/event-poster.jpg")).toBe(false);
  });

  it("속초시시설관리공단 행사 게시판은 bmode=view인 상세 주소만 허용한다", () => {
    expect(isLikelyEventDetailUrl("https://www.sokchosiseol.or.kr/bbs/event.do")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokchosiseol.or.kr/bbs/event.do?articleseq=11208")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokchosiseol.or.kr/bbs/event.do?articleseq=11208&mode=view")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokchosiseol.or.kr/bbs/event.do?articleseq=11208&bmode=list")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokchosiseol.or.kr/bbs/event.do?bmode=view")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.sokchosiseol.or.kr/bbs/event.do?articleseq=11208&bmode=view")).toBe(true);
    expect(isLikelyEventDetailUrl("https://sokchosiseol.or.kr/bbs/event.do/?bmode=VIEW&articleseq=11208")).toBe(true);
  });

  it("속초시립도서관 강좌 상세는 허용하고 강좌 목록은 거부한다", () => {
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/eng/menu/391/lecture-event/160")).toBe(true);
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/sokcho/menu/380/lecture-event/155/")).toBe(true);
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/eng/menu/391/lecture-event/list/all")).toBe(false);
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/eng/menu/391/lecture-event")).toBe(false);
  });

  it("속초시립도서관은 post·movie·강좌 상세 경로만 허용한다", () => {
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/sokcho/menu/259/board/51/post/1079")).toBe(true);
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/sokcho/menu/258/movie/82")).toBe(true);
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/sokcho/menu/259/board/51")).toBe(false);
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/sokcho/menu/259/board/51/post")).toBe(false);
    expect(isLikelyEventDetailUrl("https://library.sokcho.go.kr/login/post/1079")).toBe(false);
  });

  it("문화체육관광부는 festivalView와 pSeq 조합만 허용한다", () => {
    expect(isLikelyEventDetailUrl("https://www.mcst.go.kr/site/s_culture/festival/festivalView.jsp?pSeq=13468&pRo=12")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.mcst.go.kr/site/s_culture/festival/festivalView.jsp")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.mcst.go.kr/site/s_culture/festival/festivalList.jsp?pSeq=13468")).toBe(false);
    expect(isLikelyEventDetailUrl("https://www.mcst.go.kr/login?pSeq=13468")).toBe(false);
  });

  it("알려지지 않은 기관도 인증 화면과 일반 목록 경로는 거부한다", () => {
    expect(isLikelyEventDetailUrl("https://events.example.com/login?articleSeq=1")).toBe(false);
    expect(isLikelyEventDetailUrl("https://events.example.com/member/login.do?articleSeq=1")).toBe(false);
    expect(isLikelyEventDetailUrl("https://events.example.com/account/signin")).toBe(false);
    expect(isLikelyEventDetailUrl("https://events.example.com/auth/callback/event/1")).toBe(false);
    expect(isLikelyEventDetailUrl("https://events.example.com/events")).toBe(false);
    expect(isLikelyEventDetailUrl("https://events.example.com/board/list.do")).toBe(false);
    expect(isLikelyEventDetailUrl("https://events.example.com/festival/festivalList.jsp?id=1")).toBe(false);
    expect(isLikelyEventDetailUrl("https://events.example.com/events/summer-night-2026")).toBe(true);
  });

  it("속초문화관광재단은 HTTPS 행사 상세 식별자가 있는 주소만 허용하고 HTTP·목록은 거부한다", () => {
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431")).toBe(true);
    expect(isLikelyEventDetailUrl("https://www.sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431")).toBe(true);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/sokchocf/community/notice?page=1&articleSeq=4431")).toBe(true);

    // HTTPS가 지원되므로 HTTP는 거부하고, HTTPS 목록·홈·빈 식별자·이미지 경로도 차단
    expect(isLikelyEventDetailUrl("http://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431")).toBe(false);
    expect(isLikelyEventDetailUrl("http://www.sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/?articleSeq=4431")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/sokchocf/community/notice")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/sokchocf/community/notice?page=2")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/sokchocf/community/notice?articleSeq=")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/sokchocf/community/notice?articleSeq=%20")).toBe(false);
    expect(isLikelyEventDetailUrl("https://sokchocf.or.kr/images/poster.jpg?articleSeq=4431")).toBe(false);
  });

  it("HTTP 전용 속초 공식·준공식 기관 4곳은 상세 식별자가 있는 주소만 허용하고 대표 홈·목록·공백 식별자·이중 슬래시는 거부한다", () => {
    const allowed = [
      "http://sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
      "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
      "HTTP://WWW.SC1365.OR.KR:80/programs/user/community/notice/readnum.asp?idx=1307",
      "http://sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452",
      "http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452",
      "http://happysokcho.org/bbs/board.php?bo_table=notice&wr_id=10",
      "http://www.happysokcho.org/bbs/board.php?bo_table=notice&wr_id=10",
      "http://sokcho21.kr/bbs/board.php?bo_table=notice&wr_id=10",
      "http://www.sokcho21.kr/bbs/board.php?bo_table=notice&wr_id=10",
      "https://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
    ];
    for (const url of allowed) {
      expect(isLikelyEventDetailUrl(url), url).toBe(true);
    }

    const rejected = [
      // 대표 홈·목록·무의미 쿼리
      "http://www.sc1365.or.kr",
      "http://www.sc1365.or.kr/",
      "http://www.sc1365.or.kr/?idx=1307",
      "http://www.sc1365.or.kr/Programs/User/community/notice/index.asp",
      "http://www.sc1365.or.kr/Programs/User/community/notice/index.asp?idx=1307",
      "http://www.sokchosports.com/",
      "http://www.sokchosports.com/bbs/board.php?bo_table=notice",
      "http://www.happysokcho.org/",
      "http://www.happysokcho.org/bbs/board.php?bo_table=notice",
      "http://www.sokcho21.kr/",
      "http://www.sokcho21.kr/bbs/board.php?bo_table=notice",
      // 빈 값 및 디코드 시 공백뿐인 식별자
      "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=",
      "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=%20",
      "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=+",
      "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=+%20+",
      "http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=%20",
      "http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=+",
      "http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=%09",
      // 이중 슬래시 경로·인증 경로·정적 이미지
      "http://www.sc1365.or.kr//programs/user/community/notice/readnum.asp?idx=1307",
      "http://www.sokchosports.com/bbs//board.php?bo_table=notice&wr_id=452",
      "http://www.sc1365.or.kr/login?idx=1307",
      "http://www.sc1365.or.kr/images/poster.jpg?idx=1307",
    ];
    for (const url of rejected) {
      expect(isLikelyEventDetailUrl(url), url).toBe(false);
    }
  });

  it("HTTP 화이트리스트 우회(접미사·서브도메인·후행 점·userinfo·비표준 포트·이중 슬래시·위험 프로토콜)를 차단한다", () => {
    const bypassUrls = [
      // 미검증 일반 HTTP 및 HTTPS 지원 기관의 HTTP 다운그레이드
      "http://example.com/events/summer-2026?articleSeq=1",
      "http://www.sokcho.go.kr/sc/event/program?eventSeq=669",
      "http://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431",
      // 호스트 접미사·서브도메인·FQDN 후행 점 우회
      "http://evilsc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
      "http://sub.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
      "http://sc1365.or.kr.evil.com/programs/user/community/notice/readnum.asp?idx=1307",
      "http://sc1365.or.kr./programs/user/community/notice/readnum.asp?idx=1307",
      "http://www.sokchosports.com./bbs/board.php?bo_table=notice&wr_id=452",
      // userinfo 우회
      "http://sc1365.or.kr@evil.com/programs/user/community/notice/readnum.asp?idx=1307",
      "http://user:pass@www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
      "http://@www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
      "https://user:pass@example.com/events/summer-2026",
      // 비표준 포트 우회
      "http://www.sc1365.or.kr:8080/programs/user/community/notice/readnum.asp?idx=1307",
      "http://www.sokchosports.com:443/bbs/board.php?bo_table=notice&wr_id=452",
      "http://www.happysokcho.org:0/bbs/board.php?bo_table=notice&wr_id=10",
      // 이중 슬래시·역슬래시 우회
      "http://www.sc1365.or.kr//programs/user/community/notice/readnum.asp?idx=1307",
      "http://www.sokchosports.com/bbs//board.php?bo_table=notice&wr_id=452",
      "http://www.sc1365.or.kr\\@evil.com/programs/user/community/notice/readnum.asp?idx=1307",
      // 위험 프로토콜
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "ftp://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
    ];
    for (const url of bypassUrls) {
      expect(isLikelyEventDetailUrl(url), url).toBe(false);
      expect(isAllowedEventSourceUrl(url), url).toBe(false);
    }
  });

  it("관리자 수동 폼 출처 URL 검증은 HTTPS 일반 주소와 허용된 공식·준공식 기관의 HTTP 상세 주소만 허용한다", () => {
    expect(isAllowedEventSourceUrl("https://official.example.com/custom-view")).toBe(true);
    expect(isAllowedEventSourceUrl("https://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431")).toBe(true);
    expect(isAllowedEventSourceUrl("http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307")).toBe(true);
    expect(isAllowedEventSourceUrl("http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452")).toBe(true);
    expect(isAllowedEventSourceUrl("http://www.happysokcho.org/bbs/board.php?bo_table=notice&wr_id=10")).toBe(true);
    expect(isAllowedEventSourceUrl("http://www.sokcho21.kr/bbs/board.php?bo_table=notice&wr_id=10")).toBe(true);
    expect(isAllowedEventSourceUrl("http://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431")).toBe(false);
    expect(isAllowedEventSourceUrl("http://www.sc1365.or.kr/")).toBe(false);
    expect(isAllowedEventSourceUrl("http://www.sokchosports.com/bbs/board.php?bo_table=notice")).toBe(false);
  });
});
