"use client";

import { AdminStatusSelect } from "@/components/admin/status-select";
import { TransitionLink } from "@/components/ui/transition-link";
import { EventDeleteControl } from "@/features/events/admin/components/event-delete-control";
import { eventStatusSelectOptions, statusControlStyles } from "@/features/events/admin/components/status-control-styles";
import { useEventReviewStatus } from "@/features/events/admin/components/use-event-review-status";
import type { AdminEventListItem } from "@/features/events/admin/mappers";

/** 관리자 행사 목록 데스크톱 테이블 행(4열). 상태 표시·변경은 AdminStatusSelect 하나로 통합하고 삭제 아이콘을 분리한다. */
export function EventReviewRow({ event }: { event: AdminEventListItem }) {
  const { status, isPending, error, changeStatus } = useEventReviewStatus(event.id, event.reviewStatus);

  return (
    <tr className="border-t border-line align-top">
      <td className="min-w-0 px-4 py-3">
        <TransitionLink href={`/admin/events/${event.id}`} prefetch={false} className="break-keep font-bold text-content-strong hover:text-primary-text">
          {event.title}
        </TransitionLink>
        <p className="mt-1 break-all text-caption text-content-subtle">/{event.slug}</p>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-content">
        {Math.max(0, event.viewCount).toLocaleString("ko-KR")}회
      </td>
      <td className="px-4 py-3 text-content-muted">{event.sourceName}</td>
      <td className={statusControlStyles.actionCell}>
        <div className="flex items-center justify-end gap-2">
          <AdminStatusSelect
            value={status}
            options={eventStatusSelectOptions}
            onChange={changeStatus}
            itemTitle={event.title}
            isPending={isPending}
            align="right"
          />
          <EventDeleteControl event={event} variant="icon" />
        </div>
        {error !== null && (
          <p role="alert" className={statusControlStyles.errorBoxTable}>
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}

/** 관리자 행사 목록 모바일 카드(360px 기준). 테이블 대신 세로 카드로 렌더링해 가로 스크롤을 없앤다. */
export function EventReviewCard({ event }: { event: AdminEventListItem }) {
  const { status, isPending, error, changeStatus } = useEventReviewStatus(event.id, event.reviewStatus);

  return (
    <article className="rounded-card bg-surface p-4 ring-1 ring-line">
      <div>
        <TransitionLink href={`/admin/events/${event.id}`} prefetch={false} className="block min-w-0 break-keep font-bold text-content-strong hover:text-primary-text">
          {event.title}
        </TransitionLink>
        <p className="mt-1 break-all text-caption text-content-subtle">
          /{event.slug} · {event.sourceName} · 조회 <span className="tabular-nums">{Math.max(0, event.viewCount).toLocaleString("ko-KR")}</span>회
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <AdminStatusSelect
          value={status}
          options={eventStatusSelectOptions}
          onChange={changeStatus}
          itemTitle={event.title}
          isPending={isPending}
          align="left"
        />
        <EventDeleteControl event={event} variant="icon" />
      </div>
      {error !== null && (
        <p role="alert" className={statusControlStyles.errorBox}>
          {error}
        </p>
      )}
    </article>
  );
}
