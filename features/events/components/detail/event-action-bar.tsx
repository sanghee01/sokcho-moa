"use client";

import { BottomActionBar } from "@/components/ui/bottom-action-bar";
import { getButtonClassName } from "@/components/ui/button-styles";
import { TransitionLink } from "@/components/ui/transition-link";
import { useCurrentTime } from "@/features/events/components/use-current-time";
import { deriveEventUnavailableReason, getActiveEventApplicationUrl } from "@/features/events/model/event-state";
import { getActiveTopicLinkLabel } from "@/features/events/model/format";
import type { EventStatusFields } from "@/features/events/model/status-fields";
import { categoryLabels, type EventCategory } from "@/features/events/model/taxonomy";
import { eventTopicPath } from "@/features/events/model/topics";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 행사 상세의 핵심 정보 직후 CTA 묶음(2026-12-08 개편).
 * - 신청 가능·오늘 마감·신청 예정이고 신청 URL이 있으면 신청·예매를 주 CTA(primary), 행사 안내를 보조 CTA(tonal)로 구분한다.
 * - 신청이 마감된 행사는 신청·예매 버튼을 숨기고, 핵심 정보 바로 아래에 마감 안내와 같은 분야 진행 중 행사 목록(/topics/{category}) 보조 링크를 둔다.
 * - 캐시된 상세 페이지에서도 마감 시각이 지나면 배지·핵심 정보와 함께 버튼 상태가 즉시 바뀌도록 useCurrentTime을 쓴다.
 */
export function EventActionBar({
  slug,
  category,
  sourceUrl,
  status,
  renderedAt,
}: {
  slug: string;
  category: EventCategory;
  sourceUrl: string;
  status: EventStatusFields;
  renderedAt: string;
}) {
  const now = useCurrentTime(renderedAt);
  const applicationUrl = getActiveEventApplicationUrl(status, now);
  const base = { event_slug: slug, event_category: category, link_position: "action_bar" } as const;

  return (
    <>
      {deriveEventUnavailableReason(status, now) === "application_closed" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface-subtle px-4 py-3">
          <p className="text-label text-content-muted">사전 신청이 마감됐어요.</p>
          <TransitionLink
            href={eventTopicPath(category)}
            pendingLabel={`속초 ${categoryLabels[category]} 목록 불러오는 중`}
            showPendingIndicator={false}
            className={getButtonClassName({ variant: "tonal" })}
          >
            {getActiveTopicLinkLabel(category)}
          </TransitionLink>
        </div>
      )}
      <BottomActionBar
        accentLink={applicationUrl === null ? null : {
          href: applicationUrl,
          label: "신청·예매",
          variant: "primary",
          analytics: analyticsData("application_link_clicked", base),
        }}
        primaryLink={{
          href: sourceUrl,
          label: "행사 안내",
          variant: applicationUrl === null ? "primary" : "tonal",
          analytics: analyticsData("source_link_clicked", { ...base, source_type: "primary" }),
        }}
        share={{ path: `/events/${encodeURIComponent(slug)}`, contentType: "event", itemId: slug }}
      />
    </>
  );
}
