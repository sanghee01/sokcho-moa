"use client";

import { useSearchParams } from "next/navigation";
import { EventBrowseContent } from "@/features/events/components/browse/event-browse-content";
import type { EventListItem } from "@/features/events/model/event-list";
import type { EventTopic } from "@/features/events/model/topics";
import { searchParamsToRecord } from "@/lib/search-params";
import { useCurrentTime } from "@/lib/use-current-time";

/**
 * 정적 생성(SSG)된 홈·주제 목록을 브라우저에서 URL 쿼리(?status=closed, ?sort=views 등)와
 * 현재 시각(useCurrentTime)으로 실시간 필터·정렬한다(2026-12-08).
 */
export function EventBrowseLive({
  events,
  topic,
  renderedAt,
}: {
  events: EventListItem[];
  topic?: EventTopic;
  renderedAt: string;
}) {
  const searchParams = useSearchParams();
  const now = useCurrentTime(renderedAt);
  const rawParams = searchParams ? searchParamsToRecord(searchParams) : {};

  return <EventBrowseContent events={events} topic={topic} rawParams={rawParams} now={now} isLive />;
}
