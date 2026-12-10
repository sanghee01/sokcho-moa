// 홈의 "이번 주 속초 행사"를 고르는 규칙(2026-12-09 홈 개편, 2026-12-10 홈 요약 명세 v1 2-2로 바꿈).
import {
  DEFAULT_EVENT_SORT,
  overlapsEventSchedule,
  sortEvents,
  type EventListItem,
} from "@/features/events/model/event-list";
import { isEventClosedForDiscovery } from "@/features/events/model/event-state";
import { formatShortDateRange } from "@/features/events/model/format";
import { DAY_MS, getSeoulDateParts, getSeoulMidnight } from "@/lib/seoul-time";

/** 홈에 보이는 행사 카드 수. 모바일 2열·데스크톱 4열 격자가 빈칸 없이 찬다. */
export const HOME_EVENT_VISIBLE_LIMIT = 4;

/** 먼저 보는 범위(오늘부터 7일). 이 안에 4개가 안 되면 14일로 늘리고 제목을 "다가오는 속초 행사"로 바꾼다. */
export const HOME_EVENT_WEEK_DAYS = 7;
export const HOME_EVENT_UPCOMING_DAYS = 14;

/**
 * 정적 생성 때 HTML에 넣어 두는 후보의 범위와 수. 브라우저가 지금 시각 기준으로 끝난 행사를 빼고 다시 고른다.
 * 관리자 저장이 2주쯤 없어도 14일 범위를 채울 수 있게 4주 안 행사를 넣고, 카드에 쓰는 필드만 실어 payload를 줄인다.
 */
const HOME_EVENT_CANDIDATE_DAYS = 28;
export const HOME_EVENT_CANDIDATE_LIMIT = 24;

export const homeEventTitles = {
  week: "이번 주 속초 행사",
  upcoming: "다가오는 속초 행사",
} as const;

export type HomeEventMode = keyof typeof homeEventTitles;

export interface HomeEventSchedule<T extends EventListItem> {
  mode: HomeEventMode;
  /** 제목 옆 기간 캡션의 범위: 오늘(KST) 0시부터 days일 뒤 0시까지 */
  range: { start: Date; end: Date };
  events: T[];
}

/** 오늘(KST) 0시부터 days일. 끝은 마지막 날 다음 날 0시(포함하지 않음)다. */
export function getHomeEventRange(now: Date, days: number) {
  const { year, month, day } = getSeoulDateParts(now);
  return { start: getSeoulMidnight(year, month, day), end: getSeoulMidnight(year, month, day + days) };
}

/** 제목 옆 기간 캡션(예: "12.9 – 12.15"). 표기는 목록 카드의 날짜와 같은 formatShortDateRange다. */
export function formatHomeEventRange(range: { start: Date; end: Date }, now: Date) {
  const lastDay = new Date(range.end.getTime() - DAY_MS);
  return formatShortDateRange(range.start.toISOString(), lastDay.toISOString(), now);
}

/**
 * 지금 참여할 수 있는(공개, 종료·신청 마감 아님) 행사 중 지금부터 range.end 전에 열리는 것을 행사일순으로.
 * 시작을 오늘 0시가 아니라 지금으로 잡아, 회차형 행사의 오늘 오전에 끝난 회차를 세지 않는다.
 */
function selectOpenEventsUntil<T extends EventListItem>(events: readonly T[], now: Date, end: Date) {
  const open = events.filter((event) =>
    event.reviewStatus === "published"
    && !isEventClosedForDiscovery(event, now)
    && overlapsEventSchedule(event, { start: now, end }));
  return sortEvents(open, DEFAULT_EVENT_SORT, now);
}

/**
 * 홈의 행사 구역(명세 2-2). 오늘부터 7일 안에 열리거나 진행 중인 행사가 4개 이상이면 "이번 주"로 4개,
 * 모자라면 "다가오는"으로 바꾸고 14일로 늘려 4개까지 고른다. 14일 안에도 없으면 events가 비어 화면이 빈 안내를 보인다.
 * 정렬은 행사 목록 기본(DEFAULT_EVENT_SORT, 행사일순)과 같다.
 */
export function selectHomeEventSchedule<T extends EventListItem>(events: readonly T[], now: Date): HomeEventSchedule<T> {
  const week = getHomeEventRange(now, HOME_EVENT_WEEK_DAYS);
  const weekEvents = selectOpenEventsUntil(events, now, week.end);
  if (weekEvents.length >= HOME_EVENT_VISIBLE_LIMIT) {
    return { mode: "week", range: week, events: weekEvents.slice(0, HOME_EVENT_VISIBLE_LIMIT) };
  }
  const upcoming = getHomeEventRange(now, HOME_EVENT_UPCOMING_DAYS);
  return { mode: "upcoming", range: upcoming, events: selectOpenEventsUntil(events, now, upcoming.end).slice(0, HOME_EVENT_VISIBLE_LIMIT) };
}

/**
 * 정적 생성 때 HTML에 넣을 후보. 브라우저는 이 후보에서 지금 시각으로 selectHomeEventSchedule을 다시 부른다.
 * 보장하는 것: 끝났거나 신청이 마감된 행사는 언제 열어도 보이지 않는다.
 * 보장하지 않는 것: 저장 없이 4주가 넘게 지나거나 4주 안 행사가 후보 수보다 많으면, 후보에 못 든 행사가 지금 기준으로는 더 앞일 수 있다.
 * 관리자가 행사를 저장하면 홈을 다시 만들어 후보도 새로 고른다.
 */
export function selectHomeEventCandidates<T extends EventListItem>(events: readonly T[], now: Date): T[] {
  const horizon = getHomeEventRange(now, HOME_EVENT_CANDIDATE_DAYS);
  return selectOpenEventsUntil(events, now, horizon.end).slice(0, HOME_EVENT_CANDIDATE_LIMIT);
}
