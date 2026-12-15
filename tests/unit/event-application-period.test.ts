import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import { EventActionBar } from "@/features/events/components/detail/event-action-bar";
import { EventFactList } from "@/features/events/components/detail/event-fact-list";
import {
  formatApplicationPeriod,
  getActiveTopicLinkLabel,
  getEventApplicationDisplay,
} from "@/features/events/model/format";
import { pickEventStatusFields } from "@/features/events/model/status-fields";
import { makeEvent } from "@/tests/unit/support/event-builder";

// 상세 핵심 정보(.ai/DESIGN.md 4단계)의 신청 기간 표기. 목록과 같은 짧은 날짜 표기를 쓴다. 기준 시각은 KST로 적는다.
const MONDAY_NOON = new Date("2026-07-20T12:00:00+09:00");

describe("formatApplicationPeriod", () => {
  it("시작과 마감이 다른 날이면 시작 – 마감으로 보여 준다", () => {
    expect(formatApplicationPeriod("2026-07-01T09:00:00+09:00", "2026-07-24T18:00:00+09:00", MONDAY_NOON)).toBe("7.1 – 7.24");
  });

  it("마감만 있으면 마감일까지로 보여 준다", () => {
    expect(formatApplicationPeriod(null, "2026-07-24T18:00:00+09:00", MONDAY_NOON)).toBe("7.24 (금)까지");
  });

  it("시작만 있으면 시작일부터로 보여 준다", () => {
    expect(formatApplicationPeriod("2026-07-01T09:00:00+09:00", null, MONDAY_NOON)).toBe("7.1 (수)부터");
  });

  it("신청 기간이 없으면 null이다", () => {
    expect(formatApplicationPeriod(null, null, MONDAY_NOON)).toBeNull();
  });
});

describe("getEventApplicationDisplay", () => {
  it("신청 기간과 신청 링크가 모두 없으면 별도 신청 없음으로 보여 준다", () => {
    expect(getEventApplicationDisplay(makeEvent({ applicationUrl: "   " }), MONDAY_NOON)).toEqual({
      periodLabel: null,
      stateLabel: "별도 신청 없음",
      state: "not_applicable",
    });
  });

  it("신청 기간 없이 신청·예매 링크만 있어도 별도 신청 없음이 아니라 사전 신청 · 신청 가능으로 보여 준다", () => {
    const linkOnlyEvent = makeEvent({
      slug: "2026-monthly-harang-season-temperature-sokcho",
      applicationStartAt: null,
      applicationEndAt: null,
      applicationUrl: "https://example.com/apply",
    });

    expect(getEventApplicationDisplay(linkOnlyEvent, MONDAY_NOON)).toEqual({
      periodLabel: "사전 신청",
      stateLabel: "신청 가능",
      state: "open",
    });
  });

  it("신청 기간 없이 신청 링크만 있는 행사가 이미 종료됐으면 신청 마감으로 보여 준다", () => {
    const endedLinkOnlyEvent = makeEvent({
      eventStartAt: "2026-07-10T09:00:00+09:00",
      eventEndAt: "2026-07-10T18:00:00+09:00",
      applicationUrl: "https://example.com/apply",
    });

    expect(getEventApplicationDisplay(endedLinkOnlyEvent, MONDAY_NOON)).toEqual({
      periodLabel: "사전 신청",
      stateLabel: "신청 마감",
      state: "closed",
    });
  });

  it("신청 시작일 전·진행 중·오늘 마감·마감 후 상태를 기간과 함께 일관되게 보여 준다", () => {
    const upcomingApplication = makeEvent({
      applicationStartAt: "2026-07-25T09:00:00+09:00",
      applicationEndAt: "2026-07-30T18:00:00+09:00",
    });
    expect(getEventApplicationDisplay(upcomingApplication, MONDAY_NOON)).toEqual({
      periodLabel: "7.25 – 7.30",
      stateLabel: "신청 예정",
      state: "upcoming",
    });

    const closingToday = makeEvent({
      applicationStartAt: "2026-07-01T09:00:00+09:00",
      applicationEndAt: "2026-07-20T18:00:00+09:00",
    });
    expect(getEventApplicationDisplay(closingToday, MONDAY_NOON)).toEqual({
      periodLabel: "7.1 – 7.20",
      stateLabel: "오늘 마감",
      state: "closing_today",
    });

    const closed = makeEvent({
      applicationEndAt: "2026-07-19T18:00:00+09:00",
      applicationUrl: "https://example.com/apply",
    });
    expect(getEventApplicationDisplay(closed, MONDAY_NOON)).toEqual({
      periodLabel: "7.19 (일)까지",
      stateLabel: "신청 마감",
      state: "closed",
    });
  });
});

describe("getActiveTopicLinkLabel", () => {
  it("마감 행사 상세에서 같은 분야의 진행 중 일정으로 가는 보조 링크 문구를 만든다", () => {
    expect(getActiveTopicLinkLabel("education")).toBe("진행 중인 교육 일정 보기");
    expect(getActiveTopicLinkLabel("performance")).toBe("진행 중인 공연 일정 보기");
    expect(getActiveTopicLinkLabel("other")).toBe("진행 중인 다른 행사 보기");
  });
});

describe("상세 핵심 정보·행동 바 신청 표기 일관성", () => {
  it("신청 기간 없이 신청 링크만 있는 행사도 핵심 정보와 CTA, GA4 속성을 일관되게 그린다", () => {
    const renderedAt = MONDAY_NOON.toISOString();
    const event = makeEvent({
      slug: "2026-monthly-harang-season-temperature-sokcho",
      category: "education",
      applicationStartAt: null,
      applicationEndAt: null,
      applicationUrl: "https://example.com/apply",
      sourceUrl: "https://example.com/source",
    });

    const factsHtml = renderToStaticMarkup(createElement(EventFactList, { event, renderedAt }));
    expect(factsHtml).toContain("사전 신청");
    expect(factsHtml).toContain("신청 가능");
    expect(factsHtml).not.toContain("별도 신청 없음");

    const actionHtml = renderToStaticMarkup(createElement(EventActionBar, {
      slug: event.slug,
      category: event.category,
      sourceUrl: event.sourceUrl,
      status: pickEventStatusFields(event),
      renderedAt,
    }));
    expect(actionHtml).toContain("신청·예매");
    expect(actionHtml).toContain("행사 안내");
    expect(actionHtml).toContain('data-analytics-event="application_link_clicked"');
    expect(actionHtml).toContain('data-analytics-event="source_link_clicked"');
    expect(actionHtml).not.toContain("사전 신청이 마감됐어요.");
  });

  it("신청 마감 행사는 신청·예매 버튼을 숨기고 같은 카테고리의 진행 중 행사 보조 링크를 보여 준다", () => {
    const renderedAt = MONDAY_NOON.toISOString();
    const closedEvent = makeEvent({
      slug: "closed-education-event",
      category: "education",
      applicationEndAt: "2026-07-19T18:00:00+09:00",
      applicationUrl: "https://example.com/apply",
      sourceUrl: "https://example.com/source",
    });

    const actionHtml = renderToStaticMarkup(createElement(EventActionBar, {
      slug: closedEvent.slug,
      category: closedEvent.category,
      sourceUrl: closedEvent.sourceUrl,
      status: pickEventStatusFields(closedEvent),
      renderedAt,
    }));
    expect(actionHtml).not.toContain("신청·예매");
    expect(actionHtml).toContain("사전 신청이 마감됐어요.");
    expect(actionHtml).toContain('href="/topics/education"');
    expect(actionHtml).toContain("진행 중인 교육 일정 보기");
    expect(actionHtml).toContain("행사 안내");
  });

  it("허용된 공식 기관의 HTTP 행사 안내 URL도 새 창 보안 속성(noopener noreferrer)과 GA4 속성을 유지한다", () => {
    const renderedAt = MONDAY_NOON.toISOString();
    const httpEvent = makeEvent({
      slug: "sc1365-http-event",
      category: "experience",
      sourceName: "속초시자원봉사센터",
      sourceUrl: "http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307",
    });

    const actionHtml = renderToStaticMarkup(createElement(EventActionBar, {
      slug: httpEvent.slug,
      category: httpEvent.category,
      sourceUrl: httpEvent.sourceUrl,
      status: pickEventStatusFields(httpEvent),
      renderedAt,
    }));
    expect(actionHtml).toContain('href="http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307"');
    expect(actionHtml).toContain('target="_blank"');
    expect(actionHtml).toContain('rel="noopener noreferrer"');
    expect(actionHtml).toContain('data-analytics-event="source_link_clicked"');
  });
});
