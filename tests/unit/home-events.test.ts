import { describe, expect, it } from "vitest";
import { getSeoulRestOfWeek, selectHomeEvents } from "@/features/events/model/home-events";
import { makeEvent } from "@/tests/unit/support/event-builder";

// 기준 주: 2026-12-07(월) ~ 2026-12-13(일). 시각은 모두 UTC로 적고 옆에 KST를 단다.
const WEDNESDAY_NOON = new Date("2026-12-09T03:00:00.000Z"); // 12-09(수) 12:00 KST

function slugs(events: { slug: string }[]) {
  return events.map((event) => event.slug);
}

describe("getSeoulRestOfWeek", () => {
  it("수요일이면 오늘 0시부터 다음 월요일 0시(KST)까지다", () => {
    const range = getSeoulRestOfWeek(WEDNESDAY_NOON);
    expect(range.start.toISOString()).toBe("2026-12-08T15:00:00.000Z"); // 12-09 00:00 KST
    expect(range.end.toISOString()).toBe("2026-12-13T15:00:00.000Z"); // 12-14(월) 00:00 KST
  });

  it("일요일 밤이면 그날 하루만 남는다", () => {
    const range = getSeoulRestOfWeek(new Date("2026-12-13T14:59:00.000Z")); // 12-13(일) 23:59 KST
    expect(range.start.toISOString()).toBe("2026-12-12T15:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-13T15:00:00.000Z");
  });

  it("월요일 0시(KST)가 되면 새 주 전체다. UTC로는 아직 일요일이어도 KST로 센다", () => {
    const range = getSeoulRestOfWeek(new Date("2026-12-13T15:00:00.000Z")); // 12-14(월) 00:00 KST, UTC는 12-13(일)
    expect(range.start.toISOString()).toBe("2026-12-13T15:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-20T15:00:00.000Z"); // 12-21(월) 00:00 KST
  });

  it("주가 달을 넘어가도 다음 월요일까지다", () => {
    const range = getSeoulRestOfWeek(new Date("2026-12-31T03:00:00.000Z")); // 12-31(목) KST
    expect(range.end.toISOString()).toBe("2027-01-03T15:00:00.000Z"); // 2027-01-04(월) 00:00 KST
  });
});

describe("selectHomeEvents", () => {
  it("이번 주 행사를 날짜순으로 앞에 두고, 모자라면 다다음 주 이후 행사로 채운다", () => {
    const nextWeek = makeEvent({ slug: "next-week", eventStartAt: "2026-12-15T01:00:00.000Z", eventEndAt: "2026-12-15T05:00:00.000Z" });
    const saturday = makeEvent({ slug: "saturday", eventStartAt: "2026-12-12T01:00:00.000Z", eventEndAt: "2026-12-12T05:00:00.000Z" });
    const thursday = makeEvent({ slug: "thursday", eventStartAt: "2026-12-10T01:00:00.000Z", eventEndAt: "2026-12-10T05:00:00.000Z" });
    const farLater = makeEvent({ slug: "far-later", eventStartAt: "2027-01-10T01:00:00.000Z", eventEndAt: "2027-01-10T05:00:00.000Z" });
    const selected = selectHomeEvents([farLater, nextWeek, saturday, thursday], WEDNESDAY_NOON, 4);
    expect(slugs(selected)).toEqual(["thursday", "saturday", "next-week", "far-later"]);
  });

  it("끝난 행사와 신청이 마감된 행사는 고르지 않는다", () => {
    const ended = makeEvent({ slug: "ended", eventStartAt: "2026-12-08T01:00:00.000Z", eventEndAt: "2026-12-08T05:00:00.000Z" });
    const endedThisMorning = makeEvent({ slug: "ended-this-morning", eventStartAt: "2026-12-09T00:00:00.000Z", eventEndAt: "2026-12-09T02:00:00.000Z" });
    const applicationClosed = makeEvent({ slug: "application-closed", eventStartAt: "2026-12-11T01:00:00.000Z", eventEndAt: "2026-12-11T05:00:00.000Z", applicationEndAt: "2026-12-08T09:00:00.000Z" });
    const open = makeEvent({ slug: "open", eventStartAt: "2026-12-11T01:00:00.000Z", eventEndAt: "2026-12-11T05:00:00.000Z" });
    expect(slugs(selectHomeEvents([ended, endedThisMorning, applicationClosed, open], WEDNESDAY_NOON, 4))).toEqual(["open"]);
  });

  it("진행 중인 행사는 오늘 날짜로 치고, 같은 날이면 먼저 끝나는 행사를 앞에 둔다", () => {
    const longExhibition = makeEvent({ slug: "long-exhibition", eventStartAt: "2026-10-01T00:00:00.000Z", eventEndAt: "2027-02-28T09:00:00.000Z" });
    const endsFriday = makeEvent({ slug: "ends-friday", eventStartAt: "2026-11-20T00:00:00.000Z", eventEndAt: "2026-12-11T09:00:00.000Z" });
    const tomorrow = makeEvent({ slug: "tomorrow", eventStartAt: "2026-12-10T01:00:00.000Z", eventEndAt: "2026-12-10T05:00:00.000Z" });
    expect(slugs(selectHomeEvents([tomorrow, longExhibition, endsFriday], WEDNESDAY_NOON, 4))).toEqual(["ends-friday", "long-exhibition", "tomorrow"]);
  });

  it("날짜는 KST 날짜 단위로 비교해, 오늘 오후 행사가 오래 하는 진행 중 전시보다 앞에 온다", () => {
    const longExhibition = makeEvent({ slug: "long-exhibition", eventStartAt: "2026-10-01T00:00:00.000Z", eventEndAt: "2027-02-28T09:00:00.000Z" });
    const thisEvening = makeEvent({ slug: "this-evening", eventStartAt: "2026-12-09T09:00:00.000Z", eventEndAt: "2026-12-09T11:00:00.000Z" }); // 오늘 18~20시 KST
    expect(slugs(selectHomeEvents([longExhibition, thisEvening], WEDNESDAY_NOON, 4))).toEqual(["this-evening", "long-exhibition"]);
  });

  it("일요일에는 그날 행사만 이번 주이고, 월요일 행사는 다가오는 행사로 뒤에 온다", () => {
    const sundayNoon = new Date("2026-12-13T03:00:00.000Z"); // 12-13(일) 12:00 KST
    const monday = makeEvent({ slug: "monday", eventStartAt: "2026-12-14T01:00:00.000Z", eventEndAt: "2026-12-14T05:00:00.000Z" });
    const sundayEvening = makeEvent({ slug: "sunday-evening", eventStartAt: "2026-12-13T09:00:00.000Z", eventEndAt: "2026-12-13T11:00:00.000Z" });
    expect(slugs(selectHomeEvents([monday, sundayEvening], sundayNoon, 4))).toEqual(["sunday-evening", "monday"]);
  });

  it("회차형 행사는 오늘 뒤 가장 가까운 회차 날짜로 센다", () => {
    const occurrences = makeEvent({
      slug: "occurrences",
      scheduleMode: "occurrences",
      eventStartAt: "2026-12-01T01:00:00.000Z",
      eventEndAt: "2026-12-26T05:00:00.000Z",
      occurrences: [
        { id: "o1", startsAt: "2026-12-01T01:00:00.000Z", endsAt: "2026-12-01T05:00:00.000Z" },
        { id: "o2", startsAt: "2026-12-19T01:00:00.000Z", endsAt: "2026-12-19T05:00:00.000Z" },
      ],
    });
    const friday = makeEvent({ slug: "friday", eventStartAt: "2026-12-11T01:00:00.000Z", eventEndAt: "2026-12-11T05:00:00.000Z" });
    const nextWednesday = makeEvent({ slug: "next-wednesday", eventStartAt: "2026-12-16T01:00:00.000Z", eventEndAt: "2026-12-16T05:00:00.000Z" });
    expect(slugs(selectHomeEvents([occurrences, nextWednesday, friday], WEDNESDAY_NOON, 4))).toEqual(["friday", "next-wednesday", "occurrences"]);
  });

  it("회차형 행사의 오늘 끝난 회차는 지금 시각 기준으로 빼고 센다", () => {
    const afternoon = new Date("2026-12-09T06:00:00.000Z"); // 12-09(수) 15:00 KST
    const morningSession = { id: "o1", startsAt: "2026-12-09T01:00:00.000Z", endsAt: "2026-12-09T03:00:00.000Z" }; // 오늘 10~12시 KST
    const nextMonth = makeEvent({
      slug: "next-month",
      scheduleMode: "occurrences",
      eventStartAt: "2026-12-09T01:00:00.000Z",
      eventEndAt: "2026-12-30T03:00:00.000Z",
      occurrences: [morningSession, { id: "o2", startsAt: "2026-12-30T01:00:00.000Z", endsAt: "2026-12-30T03:00:00.000Z" }],
    });
    const friday = makeEvent({
      slug: "friday-session",
      scheduleMode: "occurrences",
      eventStartAt: "2026-12-09T01:00:00.000Z",
      eventEndAt: "2026-12-11T03:00:00.000Z",
      occurrences: [morningSession, { id: "o3", startsAt: "2026-12-11T01:00:00.000Z", endsAt: "2026-12-11T03:00:00.000Z" }],
    });
    const thursday = makeEvent({ slug: "thursday", eventStartAt: "2026-12-10T01:00:00.000Z", eventEndAt: "2026-12-30T05:00:00.000Z" });
    const nextWeek = makeEvent({ slug: "next-week", eventStartAt: "2026-12-15T01:00:00.000Z", eventEndAt: "2026-12-15T05:00:00.000Z" });
    expect(slugs(selectHomeEvents([nextMonth, friday, thursday, nextWeek], afternoon, 4)))
      .toEqual(["thursday", "friday-session", "next-week", "next-month"]);
  });

  it("후보가 모자라면 있는 만큼만, 모두 지났으면 빈 배열을 돌려준다", () => {
    const one = makeEvent({ slug: "one", eventStartAt: "2026-12-10T01:00:00.000Z", eventEndAt: "2026-12-10T05:00:00.000Z" });
    expect(slugs(selectHomeEvents([one], WEDNESDAY_NOON, 4))).toEqual(["one"]);
    // 오래 저장이 없어 정적 페이지의 후보가 모두 지난 경우
    expect(selectHomeEvents([one], new Date("2026-12-20T03:00:00.000Z"), 4)).toEqual([]);
  });

  it("하루짜리 행사만 날짜순으로 있으면, 정적 생성 때 고른 후보에서 나중 시각에 다시 골라도 전체에서 고른 것과 같다", () => {
    const events = Array.from({ length: 30 }, (_, index) => {
      const day = String(9 + Math.floor(index / 2)).padStart(2, "0");
      return makeEvent({ slug: `event-${index}`, eventStartAt: `2026-12-${day}T0${index % 2}:00:00.000Z`, eventEndAt: `2026-12-${day}T08:00:00.000Z` });
    });
    const candidates = selectHomeEvents(events, WEDNESDAY_NOON, 12);
    const later = new Date("2026-12-12T03:00:00.000Z"); // 3일 뒤 토요일
    expect(slugs(selectHomeEvents(candidates, later, 4))).toEqual(slugs(selectHomeEvents(events, later, 4)));
  });

  it("공개되지 않은 행사는 고르지 않는다", () => {
    const draft = makeEvent({ slug: "draft", reviewStatus: "pending", eventStartAt: "2026-12-10T01:00:00.000Z", eventEndAt: "2026-12-10T05:00:00.000Z" });
    expect(selectHomeEvents([draft], WEDNESDAY_NOON, 4)).toEqual([]);
  });
});
