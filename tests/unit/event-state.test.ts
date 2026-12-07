import { describe, expect, it } from "vitest";
import {
  deriveApplicationState,
  deriveEventState,
  deriveEventUnavailableReason,
  getActiveEventApplicationUrl,
  resolveEventApplicationState,
} from "@/features/events/model/event-state";
import type { Event } from "@/features/events/model/event";

const baseEvent: Event = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "test-event",
  title: "테스트 행사",
  summary: null,
  description: null,
  category: "experience",
  audiences: ["all"],
  eventStartAt: "2026-07-19T01:00:00+09:00",
  eventEndAt: "2026-07-19T18:00:00+09:00",
  operatingHours: null,
  scheduleMode: "continuous",
  occurrences: [],
  applicationStartAt: "2026-07-01T00:00:00+09:00",
  applicationEndAt: "2026-07-19T23:59:59+09:00",
  locationName: null,
  address: null,
  latitude: null,
  longitude: null,
  locationSourceUrl: null,
  locationVerifiedAt: null,
  priceText: null,
  isFree: null,
  performers: [],
  organizer: null,
  organizerUrl: null,
  contact: null,
  officialUrl: null,
  applicationUrl: null,
  imageUrl: null,
  sourceName: "테스트",
  sourceUrl: "https://example.com",
  reviewStatus: "published",
  isFeatured: false,
  viewCount: 0,
  lastVerifiedAt: null,
  publishedAt: "2026-07-01T00:00:00+09:00",
};

describe("deriveEventState", () => {
  it("행사 전·진행 중·종료를 날짜에서 계산한다", () => {
    expect(deriveEventState(baseEvent, new Date("2026-07-18T12:00:00+09:00"))).toBe("upcoming");
    expect(deriveEventState(baseEvent, new Date("2026-07-19T12:00:00+09:00"))).toBe("ongoing");
    expect(deriveEventState(baseEvent, new Date("2026-07-20T00:00:00+09:00"))).toBe("ended");
  });
});

describe("deriveApplicationState", () => {
  it("한국 날짜 기준 오늘 마감을 표시한다", () => {
    expect(deriveApplicationState(baseEvent, new Date("2026-07-19T11:00:00+09:00"))).toBe("closing_today");
  });

  it("별도 신청 정보가 없으면 not_applicable이다", () => {
    expect(deriveApplicationState({ applicationStartAt: null, applicationEndAt: null, applicationUrl: null })).toBe("not_applicable");
    expect(deriveApplicationState({ applicationStartAt: null, applicationEndAt: null, applicationUrl: "   " })).toBe("not_applicable");
  });

  it("신청 링크만 있는 행사도 행사가 종료되면 신청 상태를 마감으로 정리하고 신청 버튼 URL을 비운다", () => {
    const linkOnlyEvent = {
      ...baseEvent,
      eventStartAt: "2026-07-19T10:00:00+09:00",
      eventEndAt: "2026-07-19T18:00:00+09:00",
      applicationStartAt: null,
      applicationEndAt: null,
      applicationUrl: " https://example.com/apply ",
    };

    const duringEvent = new Date("2026-07-19T12:00:00+09:00");
    const afterEvent = new Date("2026-07-20T00:00:00+09:00");

    expect(resolveEventApplicationState(linkOnlyEvent, duringEvent)).toBe("open");
    expect(getActiveEventApplicationUrl(linkOnlyEvent, duringEvent)).toBe("https://example.com/apply");

    expect(resolveEventApplicationState(linkOnlyEvent, afterEvent)).toBe("closed");
    expect(getActiveEventApplicationUrl(linkOnlyEvent, afterEvent)).toBeNull();
  });

  it("신청 예정·신청 가능 상태에서는 신청 URL을 노출하고 신청 마감 뒤에는 숨긴다", () => {
    const eventWithUrl = {
      ...baseEvent,
      eventStartAt: "2026-07-25T10:00:00+09:00",
      eventEndAt: "2026-07-25T18:00:00+09:00",
      applicationStartAt: "2026-07-10T00:00:00+09:00",
      applicationEndAt: "2026-07-19T23:59:59+09:00",
      applicationUrl: "https://example.com/apply",
    };

    expect(getActiveEventApplicationUrl(eventWithUrl, new Date("2026-07-05T12:00:00+09:00"))).toBe("https://example.com/apply");
    expect(getActiveEventApplicationUrl(eventWithUrl, new Date("2026-07-15T12:00:00+09:00"))).toBe("https://example.com/apply");
    expect(getActiveEventApplicationUrl(eventWithUrl, new Date("2026-07-20T00:00:00+09:00"))).toBeNull();
  });
});

describe("deriveEventUnavailableReason", () => {
  it("별도 신청이 없는 행사가 끝나면 행사 종료로 안내한다", () => {
    const event = {
      ...baseEvent,
      applicationStartAt: null,
      applicationEndAt: null,
      applicationUrl: null,
    };

    expect(deriveEventUnavailableReason(event, new Date("2026-07-20T00:00:00+09:00")))
      .toBe("event_ended");
  });

  it("신청과 행사가 모두 끝났다면 신청 마감 안내를 우선한다", () => {
    expect(deriveEventUnavailableReason(baseEvent, new Date("2026-07-20T00:00:00+09:00")))
      .toBe("application_closed");
  });
});
