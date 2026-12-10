// 홈의 "이번 주 속초 행사"를 고르는 규칙(2026-12-09 홈 개편).
import {
  eventScheduleRanges,
  overlapsEventSchedule,
  type EventListItem,
} from "@/features/events/model/event-list";
import { effectiveEnd, isEventClosedForDiscovery } from "@/features/events/model/event-state";
import { getSeoulDateParts, getSeoulMidnight } from "@/lib/seoul-time";

/** 홈에 보이는 행사 카드 수. 모바일 2열·데스크톱 4열 격자가 빈칸 없이 찬다. */
export const HOME_EVENT_VISIBLE_LIMIT = 4;

/**
 * 정적 생성 때 HTML에 넣어 두는 후보 수. 브라우저가 지금 시각 기준으로 끝난 행사를 빼고 다시 고른다.
 * 관리자 저장이 몇 주 없어도 남은 후보로 4칸을 채울 만큼 넉넉히 두되, 카드에 쓰는 필드만 실어 payload를 줄인다.
 */
export const HOME_EVENT_CANDIDATE_LIMIT = 16;

/**
 * 서울 기준 "이번 주"의 남은 날: 오늘 0시부터 다음 월요일 0시까지(월~일 주).
 * 일요일에는 그날 하루만 남고, 월요일 0시(KST)가 되면 새 주 전체가 된다.
 */
export function getSeoulRestOfWeek(now: Date) {
  const { year, month, day } = getSeoulDateParts(now);
  // 서울 날짜의 요일. 0=일요일. Date.UTC로 만든 날짜는 시간대 영향 없이 그 날짜의 요일을 준다.
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const daysUntilMonday = weekday === 0 ? 1 : 8 - weekday;
  return { start: getSeoulMidnight(year, month, day), end: getSeoulMidnight(year, month, day + daysUntilMonday) };
}

/** 서울 날짜의 0시. 시각을 버리고 날짜만 비교하려고 쓴다. */
function seoulDayStart(timestamp: number) {
  const { year, month, day } = getSeoulDateParts(new Date(timestamp));
  return getSeoulMidnight(year, month, day).getTime();
}

/**
 * 지금 이후 가장 가까운 여는 날(서울 날짜의 0시). 진행 중이면 오늘로 친다. 남은 회차가 없으면 맨 뒤로 보낸다.
 * 끝난 회차는 오늘 0시가 아니라 지금 시각으로 거른다. 오늘 오전에 끝난 회차가 행사를 오늘로 앞당기지 않게 한다.
 * 시각이 아니라 날짜로 비교해, 오늘 저녁 행사가 몇 달째 진행 중인 전시보다 뒤로 밀리지 않게 한다.
 */
function nextOpenDay(event: EventListItem, now: Date) {
  const upcoming = eventScheduleRanges(event)
    .filter(({ end }) => end >= now)
    .map(({ start }) => seoulDayStart(Math.max(start.getTime(), now.getTime())));
  return upcoming.length > 0 ? Math.min(...upcoming) : Number.POSITIVE_INFINITY;
}

/**
 * 홈의 "이번 주 속초 행사". 지금 참여할 수 있는 행사(종료·신청 마감 제외) 중
 * 이번 주에 열리는 행사를 가까운 날짜순으로 앞에 두고, 모자라면 다음 주 이후 행사로 날짜순으로 채운다.
 * 같은 날이면 먼저 끝나는 행사를 앞에 둔다(오래 하는 전시가 칸을 계속 차지하지 않게).
 *
 * 서버는 정적 생성 시각으로 후보를 넉넉히(HOME_EVENT_CANDIDATE_LIMIT) 고르고, 브라우저는 그 후보에서 지금 시각으로 다시 고른다.
 * 보장하는 것: 끝났거나 신청이 마감된 행사는 언제 열어도 보이지 않는다.
 * 보장하지 않는 것: 순서는 후보 안에서만 최선이다. 진행 중인 행사가 "오늘"로 같아지거나 회차가 뒤로 넘어가면,
 * 정적 생성 때 후보에 못 든 행사가 지금 기준으로는 더 앞일 수 있다. 관리자가 저장하면 후보가 다시 만들어진다.
 */
export function selectHomeEvents<T extends EventListItem>(events: readonly T[], now: Date, limit: number): T[] {
  // "이번 주"는 오늘 0시가 아니라 지금부터 센다. 오늘 이미 끝난 회차로 이번 주 행사가 되지 않게 한다.
  const week = { start: now, end: getSeoulRestOfWeek(now).end };
  return events
    .filter((event) => event.reviewStatus === "published" && !isEventClosedForDiscovery(event, now))
    .map((event) => ({
      event,
      isThisWeek: overlapsEventSchedule(event, week),
      nextOpenAt: nextOpenDay(event, now),
      endsAt: effectiveEnd(event.eventStartAt, event.eventEndAt).getTime(),
    }))
    .sort((a, b) =>
      Number(b.isThisWeek) - Number(a.isThisWeek)
      || a.nextOpenAt - b.nextOpenAt
      || a.endsAt - b.endsAt
      || a.event.title.localeCompare(b.event.title, "ko-KR"))
    .slice(0, limit)
    .map(({ event }) => event);
}
