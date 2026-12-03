import type { ReactNode } from "react";
import { BottomActionBar } from "@/components/ui/bottom-action-bar";
import type { Event } from "@/features/events/model/event";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 행사 상세의 하단 행동 바(components/ui/bottom-action-bar.tsx). 배치·색은 공통 부품이 정하고, 여기서는 어떤 링크를 둘지만 정한다.
 * 행사 안내는 모든 행사에 있어 항상 primary이고, 신청 링크가 있으면 그 앞에 신청·예매를 accent로 둔다.
 */
export function EventActionBar({
  event,
  leadingAction,
}: {
  event: Pick<Event, "slug" | "category" | "applicationUrl" | "sourceUrl">;
  /** 바 맨 왼쪽에 둘 저장 버튼. 다른 feature의 부품이라 app이 넘겨준다. */
  leadingAction?: ReactNode;
}) {
  // 빈 문자열도 신청 링크가 없는 것으로 본다.
  const applicationUrl = event.applicationUrl || null;
  const base = { event_slug: event.slug, event_category: event.category, link_position: "action_bar" } as const;

  return (
    <BottomActionBar
      leadingAction={leadingAction}
      accentLink={applicationUrl === null ? null : {
        href: applicationUrl,
        label: "신청·예매",
        analytics: analyticsData("application_link_clicked", base),
      }}
      primaryLink={{
        href: event.sourceUrl,
        label: "행사 안내",
        analytics: analyticsData("source_link_clicked", { ...base, source_type: "primary" }),
      }}
      share={{ path: `/events/${encodeURIComponent(event.slug)}`, contentType: "event", itemId: event.slug }}
    />
  );
}
