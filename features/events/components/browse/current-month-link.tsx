"use client";

import { ChevronRight } from "lucide-react";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import { eventMonthPath, getCurrentEventMonth } from "@/features/events/model/event-month";
import { useCurrentTime } from "@/lib/use-current-time";

/**
 * 행사 목록(/events) 아래의 이번 달 월별 페이지 링크(2026-12-11 SEO 점검). "12월 속초 행사"처럼 달로 찾는 검색어를 받는 월 페이지로 내부 링크를 준다.
 * /events는 정적 페이지라, 서버 HTML은 만든 시각(renderedAt)의 달로 그리고 브라우저는 지금 KST 달로 바꾼다(useCurrentTime, 홈 "이번 주"와 같은 방식).
 * 이번 달 페이지는 행사가 없어도 늘 열려 있어(isEventMonthPublic) 링크가 404로 가지 않는다.
 */
export function CurrentMonthLink({ renderedAt }: { renderedAt: string }) {
  const now = useCurrentTime(renderedAt);
  const month = getCurrentEventMonth(now);
  return (
    <TransitionLink
      href={eventMonthPath(month)}
      pendingLabel="월별 행사 불러오는 중"
      showPendingIndicator={false}
      className="group inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-label font-semibold text-primary-text hover:underline hover:underline-offset-4"
    >
      {month.month}월 속초 행사 모아보기
      <ChevronRight {...iconProps} size={16} className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
    </TransitionLink>
  );
}
