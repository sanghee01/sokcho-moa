"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { getButtonClassName } from "@/components/ui/button-styles";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import { eventCardGridClassName } from "@/features/events/components/event-card-grid";
import { EventCard } from "@/features/events/components/event-card";
import { EVENT_LIST_PATH } from "@/features/events/model/browse-url";
import type { EventListItem } from "@/features/events/model/event-list";
import {
  eventMonthPath,
  formatEventMonthLabel,
  partitionMonthEvents,
  type EventMonth,
} from "@/features/events/model/event-month";
import { categoryLabels, type EventCategory } from "@/features/events/model/taxonomy";
import { useCurrentTime } from "@/lib/use-current-time";

/** 달을 넘기는 정사각형 화살표(44×44px). 보조 행동이라 흰 바탕 + 테두리(secondary)와 같은 모양이다. */
const monthArrowClassName =
  "pointer-events-auto inline-flex size-11 items-center justify-center rounded-control border border-line-strong bg-surface text-content-strong hover:bg-surface-subtle";

function MonthArrow({ month, category, direction }: { month: EventMonth; category?: EventCategory; direction: "previous" | "next" }) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <Link
      // 고른 분야는 달을 넘겨도 유지한다(10월 교육 → 12월 교육).
      href={eventMonthPath(month, category)}
      aria-label={`${formatEventMonthLabel(month)} 행사 보기`}
      // 이전 달이 없으면 다음 달 화살표 혼자 남으므로 오른쪽 끝으로 민다.
      className={`${monthArrowClassName} ${direction === "next" ? "ml-auto" : ""}`}
    >
      <Icon {...iconProps} />
    </Link>
  );
}

// 분야를 고른 페이지에서는 카드에 분야를 다시 쓰지 않는다(주제 페이지와 같은 규칙, .ai/DESIGN.md EventCard).
function MonthEventSection({
  id,
  title,
  events,
  showCategory,
  now,
}: {
  id: string;
  title: string;
  events: EventListItem[];
  showCategory: boolean;
  now: Date;
}) {
  if (events.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-8 lg:mt-12">
      <h2 id={id} className="text-title-2 text-content-strong">{title}</h2>
      <div className={`mt-4 ${eventCardGridClassName}`}>
        {events.map((event) => <EventCard key={event.id} event={event} showCategory={showCategory} now={now} />)}
      </div>
    </section>
  );
}

/**
 * 월별 행사 페이지 본문(.ai/DESIGN.md 페이지 구조 > 월별 행사). 화면에는 제목과 행사 카드만 둔다.
 * 행사 수·"오늘 기준" 같은 요약 문장은 방문자에게 필요 없어 화면에 쓰지 않고 검색 설명에만 쓴다(2026-11-15 사용자 결정).
 * 맨 위는 "‹ 2026년 11월 ›" 달 넘기기다. 열지 않는 달 쪽 화살표는 두지 않는다.
 * 연·월 드롭다운은 열리는 달이 몇 개뿐이라 쓰지 않는다(2026-11-15 사용자 결정).
 * 참여할 수 있는 행사, 신청만 마감된 행사, 끝난 행사 순이다. 정적 생성(SSG) 뒤 브라우저 현재 시각으로 구역과 카드 상태를 보정한다(2026-12-10).
 */
export function EventMonthView({
  month,
  category,
  events,
  previousMonth,
  nextMonth,
  renderedAt,
}: {
  month: EventMonth;
  category?: EventCategory;
  events: EventListItem[];
  previousMonth: EventMonth | null;
  nextMonth: EventMonth | null;
  renderedAt: string;
}) {
  const now = useCurrentTime(renderedAt);
  const { current, applicationClosed, ended } = partitionMonthEvents(events, now);

  return (
    <>
      {/* 제목을 가운데 두고 화살표를 양 끝에 겹쳐 놓는다. 제목이 두 줄이 되어도 화살표는 세로 가운데에 온다. */}
      <div className="relative px-14 text-center">
        <h1 className="text-balance">
          <span className="block text-title-1 text-content-strong lg:text-title-1-lg">{formatEventMonthLabel(month)}</span>{" "}
          <span className="mt-1 block text-label text-content-muted">속초 {category ? categoryLabels[category] : "행사"} 일정</span>
        </h1>
        <nav aria-label="다른 달" className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2">
          {previousMonth !== null && <MonthArrow month={previousMonth} category={category} direction="previous" />}
          {nextMonth !== null && <MonthArrow month={nextMonth} category={category} direction="next" />}
        </nav>
      </div>
      {events.length === 0 && (
        <div className="mt-6 rounded-card bg-surface-subtle px-6 py-12 text-center">
          <p className="text-title-3 text-content-strong">아직 올라온 일정이 없어요</p>
          <p className="mt-2 text-body text-content-muted">새 일정이 올라오면 여기에 보여 드릴게요.</p>
          <TransitionLink href={EVENT_LIST_PATH} pendingLabel="행사 목록 불러오는 중" showPendingIndicator={false} className={`${getButtonClassName({ variant: "secondary" })} mt-6`}>진행 중인 행사 보기</TransitionLink>
        </div>
      )}
      <MonthEventSection id="month-current-events" title="진행 중·예정 행사" events={current} showCategory={!category} now={now} />
      <MonthEventSection id="month-application-closed-events" title="신청 마감 행사" events={applicationClosed} showCategory={!category} now={now} />
      <MonthEventSection id="month-ended-events" title="끝난 행사" events={ended} showCategory={!category} now={now} />
    </>
  );
}
