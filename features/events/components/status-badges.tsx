import { Badge } from "@/components/ui/badge";
import type { EventListItem } from "@/features/events/model/event-list";
import { selectEventBadges } from "@/features/events/model/badges";
import { LiveStatusBadges } from "@/features/events/components/live-event-status";
import { pickEventStatusFields } from "@/features/events/model/status-fields";

/**
 * 행사·신청 상태 배지. 상위 클라이언트 컴포넌트가 현재 시각(now)을 넘기면 바로 계산하고,
 * 서버 컴포넌트에서 단독으로 그릴 때는 LiveStatusBadges가 브라우저 현재 시각으로 보정한다.
 */
export function StatusBadges({ event, now, renderedAt }: { event: EventListItem; now?: Date; renderedAt?: string }) {
  if (now !== undefined) {
    const badges = selectEventBadges(event, now);
    if (badges.length === 0) return null;
    return (
      <div role="group" className="flex flex-wrap gap-1.5" aria-label="행사 상태">
        {badges.map((badge) => <Badge key={badge.label} tone={badge.tone}>{badge.label}</Badge>)}
      </div>
    );
  }
  return <LiveStatusBadges status={pickEventStatusFields(event)} renderedAt={renderedAt ?? new Date().toISOString()} />;
}
