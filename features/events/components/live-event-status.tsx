"use client";

import { Badge } from "@/components/ui/badge";
import { selectEventBadges } from "@/features/events/model/badges";
import { resolveEventApplicationState } from "@/features/events/model/event-state";
import { applicationStateLabels, getEventApplicationDisplay } from "@/features/events/model/format";
import type { EventStatusFields } from "@/features/events/model/status-fields";
import { useCurrentTime } from "@/features/events/components/use-current-time";

/**
 * 상태 배지를 방문자의 현재 시각으로 다시 고른다. 고르는 규칙은 selectEventBadges(.ai/DESIGN.md "행사 상태의 색")이고,
 * 이 컴포넌트는 시각만 바꿔 준다. 캐시된 페이지가 마감 뒤에도 "사전 신청"을 보여 주지 않게 하려는 것이다.
 */
export function LiveStatusBadges({ status, renderedAt }: { status: EventStatusFields; renderedAt: string }) {
  const now = useCurrentTime(renderedAt);
  const badges = selectEventBadges(status, now);
  if (badges.length === 0) return null;

  return (
    // 배지 사이는 6px. 4px은 배지끼리 붙어 보였다(2026-11-07 사용자 결정).
    <div role="group" className="flex flex-wrap gap-1.5" aria-label="행사 상태">
      {badges.map((badge) => <Badge key={badge.label} tone={badge.tone}>{badge.label}</Badge>)}
    </div>
  );
}

export function LiveApplicationStateLabel({ status, renderedAt }: { status: EventStatusFields; renderedAt: string }) {
  const now = useCurrentTime(renderedAt);
  return <>{applicationStateLabels[resolveEventApplicationState(status, now)]}</>;
}

/** 상세 핵심 정보의 신청 행. 신청 기간 유무·신청 링크 유무·마감 여부를 방문자의 현재 시각 기준으로 일관되게 그린다(2026-12-08). */
export function LiveApplicationFact({ status, renderedAt }: { status: EventStatusFields; renderedAt: string }) {
  const now = useCurrentTime(renderedAt);
  const display = getEventApplicationDisplay(status, now);
  if (display.periodLabel === null) return <>{display.stateLabel}</>;

  return (
    <>
      <span className="tabular-nums">{display.periodLabel}</span>
      {" · "}
      <span className="font-semibold">{display.stateLabel}</span>
    </>
  );
}
