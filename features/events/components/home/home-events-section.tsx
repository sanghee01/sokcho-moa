"use client";

import { HomeSection } from "@/components/layout/home-section";
import { EventCard } from "@/features/events/components/event-card";
import { EVENT_LIST_PATH } from "@/features/events/model/browse-url";
import type { EventListItem } from "@/features/events/model/event-list";
import { formatHomeEventRange, homeEventTitles, selectHomeEventSchedule } from "@/features/events/model/home-events";
import { analyticsData } from "@/lib/analytics/events";
import { useCurrentTime } from "@/lib/use-current-time";

/**
 * 홈 격자. 2열 → lg 4열(명세 2-2). md의 3열은 4개 중 1개가 혼자 남아 쓰지 않아, 목록의 eventCardGridClassName 대신 따로 둔다.
 */
const homeEventGridClassName = "grid grid-cols-2 gap-x-3 gap-y-5 lg:grid-cols-4 lg:gap-6";

/**
 * 홈의 행사 구역(2026-12-09 홈 개편, 2026-12-10 명세 v1 2-2). 오늘부터 7일 안 행사가 4개 이상이면 "이번 주 속초 행사",
 * 모자라면 "다가오는 속초 행사"(14일), 그래도 없으면 빈 안내와 버튼 하나만 보인다. 제목 옆에는 그 기간을 쓴다.
 * 홈은 정적 생성 + 관리자 저장 시 갱신이라, 서버가 고른 그대로 두면 마지막 저장일의 기간과 끝난 행사가 남는다.
 * 서버가 넘긴 후보에서 브라우저 현재 시각(KST)으로 제목·기간·카드를 다시 고른다. hydration 동안은 정적 생성 시각을 써서 서버 HTML과 맞춘다.
 * 매일 다시 만들기(명세 5)는 하지 않는다(2026-12-10 사용자 결정, 시간 기반 다시 만들기를 없앤 PR #8과 같은 이유).
 */
export function HomeEventsSection({ events, renderedAt }: { events: EventListItem[]; renderedAt: string }) {
  const now = useCurrentTime(renderedAt);
  const schedule = selectHomeEventSchedule(events, now);

  return (
    <HomeSection
      titleId="home-events-title"
      title={homeEventTitles[schedule.mode]}
      caption={formatHomeEventRange(schedule.range, now)}
      viewAll={{ href: EVENT_LIST_PATH, label: "속초 행사 일정 전체 보기", data: analyticsData("home_view_all_clicked", { home_section: "weekly_events" }) }}
    >
      {schedule.events.length === 0
        ? <p className="rounded-card bg-surface-subtle px-6 py-12 text-center text-title-3 text-content-strong">아직 올라온 일정이 없어요</p>
        : (
          <div className={homeEventGridClassName}>
            {schedule.events.map((event) => <EventCard key={event.id} event={event} contentSource="home_weekly_events" now={now} />)}
          </div>
        )}
    </HomeSection>
  );
}
