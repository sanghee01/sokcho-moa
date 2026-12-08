// 행사 목록의 주소 필터 해석, 필터, 정렬과 목록에서 고르는 묶음(관련 행사, 많이 보는 행사, 최근 게시).
import type { Event } from "@/features/events/model/event";
import {
  deriveApplicationState,
  deriveEventState,
  effectiveEnd,
  isEventClosedForDiscovery,
} from "@/features/events/model/event-state";
import { isEventAudience, isEventCategory, type EventAudience, type EventCategory } from "@/features/events/model/taxonomy";
import { firstSearchParam } from "@/lib/search-params";
import { DAY_MS, getSeoulDateParts, getSeoulMidnight } from "@/lib/seoul-time";

/**
 * 목록·배너·월별·카드가 브라우저에 넘기는 필드.
 * 소개 본문·출연·연락처처럼 상세에만 쓰는 값은 빼서 그 페이로드에 실리지 않게 한다(2026-12-08).
 */
export type EventListItem = Pick<
  Event,
  | "id"
  | "slug"
  | "title"
  | "summary"
  | "category"
  | "audiences"
  | "eventStartAt"
  | "eventEndAt"
  | "scheduleMode"
  | "occurrences"
  | "applicationStartAt"
  | "applicationEndAt"
  | "applicationUrl"
  | "isFree"
  | "locationName"
  | "imageUrl"
  | "viewCount"
  | "publishedAt"
  | "reviewStatus"
  | "sourceName"
>;

type SearchableEvent = EventListItem & { description?: string | null };

export function toEventListItem(event: Event): EventListItem {
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    summary: event.summary,
    category: event.category,
    audiences: event.audiences,
    eventStartAt: event.eventStartAt,
    eventEndAt: event.eventEndAt,
    scheduleMode: event.scheduleMode,
    occurrences: event.occurrences,
    applicationStartAt: event.applicationStartAt,
    applicationEndAt: event.applicationEndAt,
    applicationUrl: event.applicationUrl,
    isFree: event.isFree,
    locationName: event.locationName,
    imageUrl: event.imageUrl,
    viewCount: event.viewCount,
    publishedAt: event.publishedAt,
    reviewStatus: event.reviewStatus,
    sourceName: event.sourceName,
  };
}

/** 이미 고른 후보에서, 그 시각에 참여할 수 있는 행사만 limit개까지 남긴다. */
export function takeOpenEvents<T extends EventListItem>(events: readonly T[], now: Date, limit: number): T[] {
  return events.filter((event) => !isEventClosedForDiscovery(event, now)).slice(0, limit);
}

export interface EventFilters {
  when?: "today" | "week" | "month";
  applicationOpen?: boolean;
  status?: "active" | "closed";
  audience?: EventAudience;
  category?: EventCategory;
  query?: string;
  sort?: "latest" | "deadline" | "views" | "published";
}

export function parseEventFilters(params: Record<string, string | string[] | undefined>): EventFilters {
  const when = firstSearchParam(params.when);
  const audience = firstSearchParam(params.audience);
  const category = firstSearchParam(params.category);
  const query = firstSearchParam(params.q)?.trim();
  const sort = firstSearchParam(params.sort);
  const status = firstSearchParam(params.status);
  return {
    when: when === "today" || when === "week" || when === "month" ? when : undefined,
    applicationOpen: firstSearchParam(params.application) === "open" || undefined,
    status: status === "closed" ? "closed" : "active",
    audience: isEventAudience(audience) ? audience : undefined,
    category: isEventCategory(category) ? category : undefined,
    query: query || undefined,
    sort: sort === "latest" || sort === "deadline" || sort === "views" || sort === "published" ? sort : undefined,
  };
}

/**
 * 화면에서 고를 수 없게 된 예전 조건(오늘·이번 주·이번 달, 신청 가능, 참여 대상)이 있는지.
 * 예전 북마크로 들어온 경우에만 값이 있고, 빈 목록 안내가 "조건 지우기"를 보여 줄지 정한다(.ai/DESIGN.md EmptyState).
 * 주소 이름 목록은 browse-url.ts의 EVENT_FILTER_PARAMS에 있다.
 */
export function hasLegacyEventFilters(filters: EventFilters) {
  return Boolean(filters.when || filters.applicationOpen || filters.audience);
}

export function filterEvents<T extends SearchableEvent>(events: readonly T[], filters: EventFilters, now = new Date()): T[] {
  const range = filters.when ? getSeoulFilterRange(filters.when, now) : null;
  const query = filters.query?.toLocaleLowerCase("ko-KR");

  return events.filter((event) => {
    if (event.reviewStatus !== "published") return false;
    const isClosed = isEventClosedForDiscovery(event, now);
    if (filters.status === "active" && isClosed) return false;
    if (filters.status === "closed" && !isClosed) return false;
    if (filters.category && event.category !== filters.category) return false;
    if (filters.audience && !event.audiences.includes(filters.audience) && !event.audiences.includes("all")) return false;
    if (filters.applicationOpen) {
      const state = deriveApplicationState(event, now);
      const isAvailable = state === "not_applicable" || state === "open" || state === "closing_today";
      if (!isAvailable || deriveEventState(event, now) === "ended") return false;
    }
    if (range && !overlapsEventSchedule(event, range)) return false;
    if (query) {
      const haystack = [event.title, event.summary ?? event.description, event.locationName, event.sourceName]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("ko-KR");
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function getRelatedEvents<T extends EventListItem>(current: EventListItem, events: readonly T[], limit = 4, now = new Date()): T[] {
  const currentStart = new Date(current.eventStartAt).getTime();
  const currentEnd = effectiveEnd(current.eventStartAt, current.eventEndAt).getTime();
  return events
    .filter((event) => event.id !== current.id && !isEventClosedForDiscovery(event, now))
    .map((event) => {
      const start = new Date(event.eventStartAt).getTime();
      const end = effectiveEnd(event.eventStartAt, event.eventEndAt).getTime();
      const overlaps = start <= currentEnd && end >= currentStart;
      const sharesAudience = event.audiences.some((audience) => current.audiences.includes(audience));
      return { event, score: (overlaps ? 4 : 0) + (event.category === current.category ? 2 : 0) + (sharesAudience ? 1 : 0) };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.event.eventStartAt.localeCompare(b.event.eventStartAt))
    .slice(0, limit)
    .map(({ event }) => event);
}

const WEEK_MS = 7 * DAY_MS;

/**
 * 7일 평균 조회수 = 누적 조회수 ÷ 올라온 뒤 지난 주 수. 올라온 지 7일이 안 됐으면 7일로 친다(하루 이틀 조회로 튀지 않게).
 * DB에는 언제 봤는지가 남지 않아 "최근 7일 실제 조회수"는 셀 수 없어, 올라온 뒤 전체 기간의 주 평균을 쓴다(2026-11-06 사용자 결정).
 */
function weeklyAverageViews(event: EventListItem, now: Date) {
  const publishedAt = event.publishedAt ? new Date(event.publishedAt).getTime() : now.getTime();
  const weeks = Math.max(1, (now.getTime() - publishedAt) / WEEK_MS);
  return event.viewCount / weeks;
}

/**
 * 홈 위쪽 "지금 많이 보는 행사". 참여할 수 있는 행사(종료·신청 마감 제외) 중 조회수가 1 이상인 것을
 * 7일 평균 조회수가 많은 순서로, 같으면 먼저 시작하는 순서로 고른다.
 * 누적 조회수로 고르면 오래전에 올라온 행사가 계속 1등을 해서 바꿨다(2026-11-06 사용자 결정).
 */
export function selectPopularEvents<T extends EventListItem>(events: readonly T[], now = new Date(), limit = 3): T[] {
  return events
    .filter((event) => event.viewCount > 0 && !isEventClosedForDiscovery(event, now))
    .map((event) => ({ event, score: weeklyAverageViews(event, now) }))
    .sort((a, b) => b.score - a.score || a.event.eventStartAt.localeCompare(b.event.eventStartAt))
    .slice(0, limit)
    .map(({ event }) => event);
}

/** 목록의 기본 정렬. 2026-11-06 게시순에서 행사일순(날짜 묶음)으로 바꿨다(.ai/DESIGN.md). */
export const DEFAULT_EVENT_SORT = "latest" satisfies NonNullable<EventFilters["sort"]>;

const RECENTLY_PUBLISHED_MS = 7 * DAY_MS;

/**
 * 속초모아에 공개된 지 7일이 지나지 않은 행사인지. 행사 날짜가 아니라 published_at(사이트에 올라온 시각)을 본다.
 * 수집이 늦어 오래전에 시작한 행사라도, 다시 찾아온 사용자에게는 처음 보는 행사이기 때문이다.
 */
export function isRecentlyPublished(event: Pick<Event, "publishedAt">, now = new Date()) {
  if (!event.publishedAt) return false;
  const elapsed = now.getTime() - new Date(event.publishedAt).getTime();
  return elapsed >= 0 && elapsed < RECENTLY_PUBLISHED_MS;
}

/** 목록 정렬은 필터 적용 뒤에 수행한다. */
export function sortEvents<T extends EventListItem>(events: readonly T[], sort: EventFilters["sort"] = "published", now = new Date()): T[] {
  return [...events].sort((a, b) => {
    if (sort === "views") {
      const viewDifference = b.viewCount - a.viewCount;
      if (viewDifference !== 0) return viewDifference;
    }

    const publishDifference = dateTimestamp(b.publishedAt) - dateTimestamp(a.publishedAt);
    if (sort === "published" && publishDifference !== 0) return publishDifference;

    if (sort === "latest") {
      const scheduleDifference = compareLatestSchedule(a, b, now);
      if (scheduleDifference !== 0) return scheduleDifference;
    }

    if (sort === "deadline") {
      const deadlineDifference = compareApplicationDeadline(a, b, now);
      if (deadlineDifference !== 0) return deadlineDifference;
    }

    if (publishDifference !== 0) return publishDifference;

    return a.eventStartAt.localeCompare(b.eventStartAt) || a.title.localeCompare(b.title, "ko-KR");
  });
}

function compareApplicationDeadline(a: EventListItem, b: EventListItem, now: Date) {
  const aDeadline = actionableApplicationDeadline(a, now);
  const bDeadline = actionableApplicationDeadline(b, now);
  if (aDeadline !== bDeadline) return aDeadline - bDeadline;
  return compareLatestSchedule(a, b, now);
}

function actionableApplicationDeadline(event: EventListItem, now: Date) {
  if (!event.applicationEndAt || deriveEventState(event, now) === "ended") return Number.POSITIVE_INFINITY;
  const applicationState = deriveApplicationState(event, now);
  if (applicationState !== "open" && applicationState !== "closing_today") return Number.POSITIVE_INFINITY;
  const deadline = dateTimestamp(event.applicationEndAt);
  return deadline >= now.getTime() ? deadline : Number.POSITIVE_INFINITY;
}

function latestSchedulePriority(event: EventListItem, now: Date) {
  const eventState = deriveEventState(event, now);
  if (eventState === "ended") return 4;
  // 아직 끝나지 않은 행사라도 사전 신청이 마감됐으면 참여·신청 가능한 행사 뒤에 둔다(2026-12-08).
  const isApplicationClosed = deriveApplicationState(event, now) === "closed";
  if (!isApplicationClosed) return eventState === "upcoming" ? 0 : 1;
  return eventState === "upcoming" ? 2 : 3;
}

function compareLatestSchedule(a: EventListItem, b: EventListItem, now: Date) {
  const aPriority = latestSchedulePriority(a, now);
  const bPriority = latestSchedulePriority(b, now);
  if (aPriority !== bPriority) return aPriority - bPriority;

  const aState = deriveEventState(a, now);
  if (aState === "ongoing") {
    return dateTimestamp(b.eventStartAt) - dateTimestamp(a.eventStartAt);
  }
  if (aState === "upcoming") {
    return dateTimestamp(a.eventStartAt) - dateTimestamp(b.eventStartAt);
  }

  return effectiveEndTimestamp(b) - effectiveEndTimestamp(a);
}

function effectiveEndTimestamp(event: EventListItem) {
  const timestamp = effectiveEnd(event.eventStartAt, event.eventEndAt).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function dateTimestamp(value: string | null) {
  const timestamp = value ? new Date(value).getTime() : 0;
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

/**
 * 실제로 열리는 날이 [start, end) 구간에 하루라도 걸치는지. 회차형 행사는 전체 기간이 아니라 회차만 본다.
 * 목록의 기간 필터와 월별 행사 페이지가 같은 기준을 쓴다.
 */
export function overlapsEventSchedule(event: EventListItem, range: { start: Date; end: Date }) {
  return eventScheduleRanges(event).some(({ start, end }) => end >= range.start && start < range.end);
}

function eventScheduleRanges(event: EventListItem) {
  const values = event.scheduleMode === "occurrences"
    ? event.occurrences.map((occurrence) => ({ startsAt: occurrence.startsAt, endsAt: occurrence.endsAt }))
    : [{ startsAt: event.eventStartAt, endsAt: event.eventEndAt }];

  return values.flatMap(({ startsAt, endsAt }) => {
    const start = new Date(startsAt);
    if (Number.isNaN(start.getTime())) return [];
    const rawEnd = effectiveEnd(startsAt, endsAt);
    const end = Number.isNaN(rawEnd.getTime()) || rawEnd < start ? start : rawEnd;
    return [{ start, end }];
  });
}

function getSeoulFilterRange(when: NonNullable<EventFilters["when"]>, now: Date) {
  const { year, month, day } = getSeoulDateParts(now);
  if (when === "month") {
    return { start: getSeoulMidnight(year, month, 1), end: getSeoulMidnight(year, month + 1, 1) };
  }
  const start = getSeoulMidnight(year, month, day);
  const days = when === "today" ? 1 : 7;
  return { start, end: new Date(start.getTime() + days * DAY_MS) };
}
