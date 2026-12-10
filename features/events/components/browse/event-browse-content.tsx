import { getButtonClassName } from "@/components/ui/button-styles";
import { TransitionLink } from "@/components/ui/transition-link";
import { eventCardGridClassName } from "@/features/events/components/event-card-grid";
import { EventCard } from "@/features/events/components/event-card";
import { EventSort } from "@/features/events/components/browse/event-sort";
import { EventViewTabs } from "@/features/events/components/browse/event-view-tabs";
import type { EventListItem } from "@/features/events/model/event-list";
import {
  buildEventBrowseHref,
  clearEventFiltersHref,
  EVENT_LIST_PATH,
  type EventSearchParams,
  withEventBrowsePath,
} from "@/features/events/model/browse-url";
import {
  DEFAULT_EVENT_SORT,
  filterEvents,
  hasLegacyEventFilters,
  parseEventFilters,
  sortEvents,
} from "@/features/events/model/event-list";
import type { EventTopic } from "@/features/events/model/topics";

interface EmptyResultContent {
  title: string;
  description?: string;
  action?: { label: string; href: string };
}

/**
 * 목록이 비었을 때 상황에 맞는 안내(2026-11-06). 사용자가 하지 않은 일("검색어를 바꾸거나 조건을 지우고")을 말하지 않고,
 * 실제로 갈 만한 곳 하나를 버튼으로 준다. 분야 이름 뒤에는 받침에 따라 바뀌는 조사를 붙이지 않는다.
 */
function getEmptyResultContent({
  closedView,
  topicLabel,
  hasLegacyFilters,
  params,
}: {
  closedView: boolean;
  topicLabel?: string;
  hasLegacyFilters: boolean;
  params: EventSearchParams;
}): EmptyResultContent {
  const label = topicLabel ?? "행사";
  if (hasLegacyFilters) {
    return { title: "조건에 맞는 행사가 없어요", action: { label: "조건 지우기", href: clearEventFiltersHref(params) } };
  }
  if (closedView) {
    return {
      title: `마감된 ${label} 기록이 아직 없어요`,
      action: { label: `진행 중인 ${label} 보기`, href: buildEventBrowseHref(params, { status: undefined }) },
    };
  }
  return {
    title: `예정되거나 진행 중인 ${label} 일정이 아직 없어요`,
    description: "새 일정이 올라오면 여기에 보여 드릴게요.",
    action: topicLabel ? { label: "전체 행사 보기", href: EVENT_LIST_PATH } : undefined,
  };
}

function EmptyResult({ content }: { content: EmptyResultContent }) {
  return (
    <div className="rounded-card bg-surface-subtle px-6 py-12 text-center">
      <p className="text-title-3 text-content-strong">{content.title}</p>
      {content.description !== undefined && <p className="mt-2 text-body text-content-muted">{content.description}</p>}
      {content.action !== undefined && (
        <TransitionLink href={content.action.href} pendingLabel="행사 목록 불러오는 중" showPendingIndicator={false} className={`${getButtonClassName({ variant: "secondary" })} mt-6`}>{content.action.label}</TransitionLink>
      )}
    </div>
  );
}

/**
 * 행사 목록 본문(상태 탭·정렬·카드 격자). 정적 생성(SSG) 시 초기 HTML(Suspense fallback)과
 * 브라우저의 실시간 필터·시각 보정(EventBrowseLive)이 같은 컴포넌트를 써서 첫 화면과 hydration 결과를 일치시킨다(2026-12-08).
 */
export function EventBrowseContent({
  events,
  topic,
  rawParams,
  now,
  renderedAt,
  isLive = false,
}: {
  events: EventListItem[];
  topic?: EventTopic;
  rawParams: EventSearchParams;
  now: Date;
  renderedAt?: string;
  isLive?: boolean;
}) {
  const browseParams = topic
    ? Object.fromEntries(Object.entries(rawParams).filter(([name]) => name !== "category"))
    : rawParams;
  const navigationParams = withEventBrowsePath(browseParams, topic?.path ?? EVENT_LIST_PATH);
  const parsedFilters = parseEventFilters(rawParams);
  const filters = topic ? { ...parsedFilters, category: topic.category } : parsedFilters;
  const filteredEvents = filterEvents(events, filters, now);
  const sort = filters.sort ?? DEFAULT_EVENT_SORT;
  const sortedEvents = sortEvents(filteredEvents, sort, now);
  const closedView = filters.status === "closed";
  const statusTab = closedView ? "closed" : "active";

  return (
    // 정적 HTML 목록은 hydration 뒤 브라우저 목록으로 통째로 바뀐다. E2E가 바뀐 뒤의 카드를 누르도록 표시를 남긴다(2026-12-10).
    <section aria-labelledby="event-results-title" data-event-view={statusTab} data-live={isLive ? "true" : undefined}>
      {/* 행사 개수는 보여 주지 않는다(2026-11-06). 구역 제목은 화면 읽기 프로그램용으로 남긴다. */}
      <h2 id="event-results-title" className="sr-only">{closedView ? "마감 행사" : "행사 목록"}</h2>
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-line">
        <EventViewTabs
          current={statusTab}
          activeHref={buildEventBrowseHref(navigationParams, { status: undefined, application: undefined })}
          closedHref={buildEventBrowseHref(navigationParams, { status: "closed", application: undefined })}
        />
        <div className="pb-1.5">
          <EventSort params={navigationParams} activeSort={filters.sort} />
        </div>
      </div>
      {sortedEvents.length === 0 ? (
        <EmptyResult
          content={getEmptyResultContent({
            closedView,
            topicLabel: topic?.label,
            hasLegacyFilters: hasLegacyEventFilters(filters),
            params: navigationParams,
          })}
        />
      ) : (
        <div className={eventCardGridClassName}>
          {sortedEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              contentSource="event_list"
              showCategory={topic === undefined}
              now={renderedAt === undefined ? now : undefined}
              renderedAt={renderedAt}
            />
          ))}
        </div>
      )}
    </section>
  );
}
