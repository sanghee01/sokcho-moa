import { Suspense } from "react";
import { JsonLd } from "@/components/seo/json-ld";
import { CurrentMonthLink } from "@/features/events/components/browse/current-month-link";
import { EventBrowseContent } from "@/features/events/components/browse/event-browse-content";
import { EventBrowseLive } from "@/features/events/components/browse/event-browse-live";
import { buildEventListStructuredData } from "@/features/events/collection-seo";
import type { EventTopic } from "@/features/events/model/topics";
import {
  DEFAULT_EVENT_SORT,
  filterEvents,
  parseEventFilters,
  sortEvents,
  toEventListItem,
} from "@/features/events/model/event-list";
import { getAllPublicEvents } from "@/features/events/queries";
import { buildTopicStructuredData } from "@/features/events/topic-seo";
import { getPublicEnv } from "@/lib/env";

/**
 * 행사 목록(/events)과 주제 페이지(/topics/[topic]) 본문. 정적 생성(SSG) + 관리자 온디맨드 갱신으로 서빙한다(2026-12-08).
 * 초기 HTML(Suspense fallback)에 기본 진행중 행사 목록과 제목·구조화 데이터를 그대로 담아 JS 없는 크롤러도
 * 모든 행사를 읽게 하고, 브라우저에서는 EventBrowseLive가 URL 조건(?status=closed, ?sort=views)과 현재 시각을 즉시 반영한다.
 */
export async function EventBrowsePage({ topic }: { topic?: EventTopic }) {
  const allEvents = await getAllPublicEvents();
  const scopedEvents = (topic ? allEvents.filter((event) => event.category === topic.category) : allEvents).map(toEventListItem);
  const now = new Date();
  const renderedAt = now.toISOString();
  const siteUrl = getPublicEnv().NEXT_PUBLIC_SITE_URL;
  // 사이트 소개 구조화 데이터(WebSite·Organization)는 홈(/)에 둔다. 목록이 /events로 옮겨 가며 홈에 남겼다(2026-12-09).
  // 행사 목록은 첫 화면(필터 없는 진행중 목록)에 그려지는 행사를 같은 순서로 ItemList에 담는다(2026-12-11).
  const jsonLd = topic
    ? buildTopicStructuredData(topic, siteUrl)
    : buildEventListStructuredData(sortEvents(filterEvents(scopedEvents, parseEventFilters({}), now), DEFAULT_EVENT_SORT, now), siteUrl);

  return (
    <main id="main-content">
      <JsonLd data={jsonLd} />

      <div className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-6">
        {/* 주제 페이지 제목은 화면 읽기 프로그램·검색엔진용으로만 남긴다. 소개 문장은 쓰지 않는다(2026-11-06). */}
        {topic !== undefined && <h1 id="topic-page-title" className="sr-only">{topic.heading}</h1>}
        {topic === undefined && <h1 id="home-hero-title" className="sr-only">속초 행사·축제 일정</h1>}
        {topic === undefined && <p className="sr-only">공연·체험·교육·전시를 포함한 속초의 최신 행사 정보를 확인하세요.</p>}

        {/* 검색창은 헤더의 통합 검색(/search)으로 옮겼다(2026-11-21 사용자 결정). */}
        <Suspense
          fallback={(
            <EventBrowseContent
              events={scopedEvents}
              topic={topic}
              rawParams={{}}
              now={now}
              renderedAt={renderedAt}
            />
          )}
        >
          <EventBrowseLive events={scopedEvents} topic={topic} renderedAt={renderedAt} />
        </Suspense>
        {/* 이번 달 월별 페이지로 가는 내부 링크(2026-12-11 SEO 점검). 분야 페이지는 분야 탭이 같은 역할이라 행사 목록에만 둔다. */}
        {topic === undefined && (
          <div className="mt-6 flex justify-center">
            <CurrentMonthLink renderedAt={renderedAt} />
          </div>
        )}
      </div>
    </main>
  );
}
