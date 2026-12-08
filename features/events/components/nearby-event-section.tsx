"use client";

import { EventCard } from "@/features/events/components/event-card";
import { takeOpenEvents, type EventListItem } from "@/features/events/model/event-list";
import { useCurrentTime } from "@/lib/use-current-time";

const NEARBY_EVENT_VISIBLE_LIMIT = 4;
const nearbyEventGridClassName = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4";

/**
 * 가볼만한 곳 상세의 "근처에서 열리는 행사". 서버가 가까운 순으로 넉넉히 고른 후보를 넘기고,
 * 브라우저 현재 시각에 끝난 행사는 빼서 다음 후보로 채운다(2026-12-08).
 */
export function NearbyEventSection({
  events,
  renderedAt,
  sectionClassName,
  titleClassName,
}: {
  events: EventListItem[];
  renderedAt: string;
  sectionClassName: string;
  titleClassName: string;
}) {
  const now = useCurrentTime(renderedAt);
  const visible = takeOpenEvents(events, now, NEARBY_EVENT_VISIBLE_LIMIT);
  if (visible.length === 0) return null;

  return (
    <section aria-labelledby="nearby-events-title" className={sectionClassName}>
      <h2 id="nearby-events-title" className={titleClassName}>근처에서 열리는 행사</h2>
      <div className={`mt-4 ${nearbyEventGridClassName}`}>
        {visible.map((event) => <EventCard key={event.id} event={event} contentSource="place_detail" now={now} />)}
      </div>
    </section>
  );
}
