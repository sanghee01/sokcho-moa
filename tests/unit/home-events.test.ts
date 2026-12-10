import { describe, expect, it } from "vitest";
import {
  HOME_EVENT_VISIBLE_LIMIT,
  formatHomeEventRange,
  getHomeEventRange,
  selectHomeEventCandidates,
  selectHomeEventSchedule,
} from "@/features/events/model/home-events";
import { makeEvent } from "@/tests/unit/support/event-builder";

// 기준: 2026-12-09(수) 12:00 KST. 시각은 모두 UTC로 적고 옆에 KST를 단다.
const WEDNESDAY_NOON = new Date("2026-12-09T03:00:00.000Z");

function slugs(events: { slug: string }[]) {
  return events.map((event) => event.slug);
}

/** KST 날짜(12월)의 낮 행사 하나. day는 12월 며칠. */
function dayEvent(slug: string, day: number) {
  const date = String(day).padStart(2, "0");
  return makeEvent({ slug, eventStartAt: `2026-12-${date}T01:00:00.000Z`, eventEndAt: `2026-12-${date}T05:00:00.000Z` });
}

describe("getHomeEventRange·formatHomeEventRange", () => {
  it("오늘(KST) 0시부터 7일이고, 캡션은 오늘부터 7일째 날까지다", () => {
    const range = getHomeEventRange(WEDNESDAY_NOON, 7);
    expect(range.start.toISOString()).toBe("2026-12-08T15:00:00.000Z"); // 12-09 00:00 KST
    expect(range.end.toISOString()).toBe("2026-12-15T15:00:00.000Z"); // 12-16 00:00 KST
    expect(formatHomeEventRange(range, WEDNESDAY_NOON)).toBe("12.9 – 12.15");
  });

  it("KST 자정이 지나면 UTC로는 아직 전날이어도 다음 날부터 센다", () => {
    const justBefore = new Date("2026-12-09T14:59:00.000Z"); // 12-09 23:59 KST
    const midnight = new Date("2026-12-09T15:00:00.000Z"); // 12-10 00:00 KST
    expect(formatHomeEventRange(getHomeEventRange(justBefore, 7), justBefore)).toBe("12.9 – 12.15");
    expect(formatHomeEventRange(getHomeEventRange(midnight, 7), midnight)).toBe("12.10 – 12.16");
  });

  it("14일로 늘리면 달을 넘어가고, 해가 바뀌면 연도를 붙인다", () => {
    const now = new Date("2026-12-24T03:00:00.000Z"); // 12-24 KST
    expect(formatHomeEventRange(getHomeEventRange(now, 14), now)).toBe("2026.12.24 – 2027.1.6");
  });
});

describe("selectHomeEventSchedule", () => {
  it("7일 안에 4개 이상 열리면 \"이번 주\"로 행사일순(DEFAULT_EVENT_SORT) 4개를 고른다", () => {
    const events = [dayEvent("sat", 12), dayEvent("thu", 10), dayEvent("tue", 15), dayEvent("fri", 11), dayEvent("wed-next", 16)];
    const schedule = selectHomeEventSchedule(events, WEDNESDAY_NOON);
    expect(schedule.mode).toBe("week");
    expect(slugs(schedule.events)).toEqual(["thu", "fri", "sat", "tue"]);
    expect(schedule.events).toHaveLength(HOME_EVENT_VISIBLE_LIMIT);
  });

  it("7일 안에 4개가 안 되면 \"다가오는 행사\"로 바꾸고 14일로 늘려 채운다", () => {
    const events = [dayEvent("thu", 10), dayEvent("eighth-day", 16), dayEvent("fourteenth-day", 22), dayEvent("fifteenth-day", 23)];
    const schedule = selectHomeEventSchedule(events, WEDNESDAY_NOON);
    expect(schedule.mode).toBe("upcoming");
    expect(schedule.range.end.toISOString()).toBe("2026-12-22T15:00:00.000Z"); // 12-23 00:00 KST
    expect(slugs(schedule.events)).toEqual(["thu", "eighth-day", "fourteenth-day"]);
  });

  it("14일 안에도 없으면 빈 목록이다", () => {
    const schedule = selectHomeEventSchedule([dayEvent("far", 30)], WEDNESDAY_NOON);
    expect(schedule.mode).toBe("upcoming");
    expect(schedule.events).toEqual([]);
  });

  it("끝난 행사, 신청이 마감된 행사, 공개하지 않은 행사는 넣지 않는다", () => {
    const endedThisMorning = makeEvent({ slug: "ended-this-morning", eventStartAt: "2026-12-09T00:00:00.000Z", eventEndAt: "2026-12-09T02:00:00.000Z" });
    const applicationClosed = makeEvent({ ...dayEvent("application-closed", 11), applicationEndAt: "2026-12-08T09:00:00.000Z" });
    const draft = makeEvent({ ...dayEvent("draft", 11), reviewStatus: "pending" });
    const open = dayEvent("open", 11);
    expect(slugs(selectHomeEventSchedule([endedThisMorning, applicationClosed, draft, open], WEDNESDAY_NOON).events)).toEqual(["open"]);
  });

  it("회차형 행사는 지금 이후의 회차로 센다. 오늘 오전에 끝난 회차 때문에 14일 안 행사가 되지 않는다", () => {
    const afternoon = new Date("2026-12-09T06:00:00.000Z"); // 12-09 15:00 KST
    const sessions = makeEvent({
      slug: "sessions",
      scheduleMode: "occurrences",
      eventStartAt: "2026-12-09T01:00:00.000Z",
      eventEndAt: "2026-12-30T03:00:00.000Z",
      occurrences: [
        { id: "o1", startsAt: "2026-12-09T01:00:00.000Z", endsAt: "2026-12-09T03:00:00.000Z" }, // 오늘 10~12시 KST
        { id: "o2", startsAt: "2026-12-30T01:00:00.000Z", endsAt: "2026-12-30T03:00:00.000Z" },
      ],
    });
    expect(selectHomeEventSchedule([sessions], afternoon).events).toEqual([]);
  });
});

describe("selectHomeEventCandidates", () => {
  it("정적 생성 때 고른 후보에서 며칠 뒤 다시 골라도, 후보가 넉넉하면 전체에서 고른 것과 같다", () => {
    const events = Array.from({ length: 20 }, (_, index) => dayEvent(`day-${index}`, 9 + index));
    const candidates = selectHomeEventCandidates(events, WEDNESDAY_NOON);
    const later = new Date("2026-12-14T03:00:00.000Z"); // 5일 뒤
    expect(slugs(selectHomeEventSchedule(candidates, later).events)).toEqual(slugs(selectHomeEventSchedule(events, later).events));
  });

  it("정적 생성 시각에 이미 끝난 행사는 후보에 넣지 않는다", () => {
    const ended = makeEvent({ slug: "ended", eventStartAt: "2026-12-08T01:00:00.000Z", eventEndAt: "2026-12-08T05:00:00.000Z" });
    expect(slugs(selectHomeEventCandidates([ended, dayEvent("open", 11)], WEDNESDAY_NOON))).toEqual(["open"]);
  });
});
