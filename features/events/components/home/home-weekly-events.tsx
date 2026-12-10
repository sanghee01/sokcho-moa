"use client";

import { eventCardGridClassName } from "@/features/events/components/event-card-grid";
import { EventCard } from "@/features/events/components/event-card";
import type { EventListItem } from "@/features/events/model/event-list";
import { HOME_EVENT_VISIBLE_LIMIT, selectHomeEvents } from "@/features/events/model/home-events";
import { useCurrentTime } from "@/lib/use-current-time";

/**
 * 홈의 "이번 주 속초 행사" 카드 4개(2026-12-09 홈 개편).
 * 홈은 정적 생성 + 관리자 저장 시 갱신이라, 서버가 고른 그대로 두면 마지막 저장일의 "이번 주"와 끝난 행사가 남는다.
 * 서버가 넉넉히 넘긴 후보에서 브라우저 현재 시각(KST)으로 다시 고른다. hydration 동안은 정적 생성 시각을 써서 서버 HTML과 맞춘다.
 */
export function HomeWeeklyEvents({ events, renderedAt }: { events: EventListItem[]; renderedAt: string }) {
  const now = useCurrentTime(renderedAt);
  const visible = selectHomeEvents(events, now, HOME_EVENT_VISIBLE_LIMIT);

  // 오래 저장이 없어 넣어 둔 후보가 모두 지난 경우. 아래 "전체 보기"가 늘 최신 목록으로 이어 준다.
  if (visible.length === 0) {
    return (
      <div className="rounded-card bg-surface-subtle px-6 py-12 text-center">
        <p className="text-title-3 text-content-strong">지금 보여 드릴 행사가 없어요</p>
        <p className="mt-2 text-body text-content-muted">전체 일정에서 다른 행사를 확인해 주세요.</p>
      </div>
    );
  }

  return (
    <div className={eventCardGridClassName}>
      {visible.map((event) => <EventCard key={event.id} event={event} contentSource="home_weekly_events" now={now} />)}
    </div>
  );
}
