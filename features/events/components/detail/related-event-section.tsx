"use client";

import { AnalyticsViewTracking } from "@/components/analytics/analytics-view-tracking";
import { eventCardGridClassName } from "@/features/events/components/event-card-grid";
import { EventCard } from "@/features/events/components/event-card";
import { takeOpenEvents, type EventListItem } from "@/features/events/model/event-list";
import type { EventCategory } from "@/features/events/model/taxonomy";
import { useCurrentTime } from "@/lib/use-current-time";

const RELATED_EVENT_VISIBLE_LIMIT = 4;

/**
 * 행사 상세의 "이 행사도 살펴보세요". 서버가 넉넉히 고른 후보를 넘기고,
 * 브라우저 현재 시각에 끝난 행사는 빼서 다음 후보로 채운다(2026-12-08).
 */
export function RelatedEventSection({
  events,
  category,
  renderedAt,
  sectionClassName,
  titleClassName,
}: {
  events: EventListItem[];
  category: EventCategory;
  renderedAt: string;
  sectionClassName: string;
  titleClassName: string;
}) {
  const now = useCurrentTime(renderedAt);
  const visible = takeOpenEvents(events, now, RELATED_EVENT_VISIBLE_LIMIT);
  if (visible.length === 0) return null;

  return (
    <section aria-labelledby="related-title" className={sectionClassName}>
      <h2 id="related-title" className={titleClassName}>이 행사도 살펴보세요</h2>
      {/* 명소와 같은 방식으로 노출을 센다. 명소를 안 누른 이유가 "아래까지 안 내려와서"인지 비교하는 기준이다(2026-11-07). */}
      <AnalyticsViewTracking name="related_events_viewed" properties={{ event_category: category }}>
        <div className={`mt-4 ${eventCardGridClassName}`}>
          {visible.map((event) => <EventCard key={event.id} event={event} contentSource="related_events" now={now} />)}
        </div>
      </AnalyticsViewTracking>
    </section>
  );
}
