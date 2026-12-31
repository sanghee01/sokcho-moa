"use client";

import { AdminStatusSelect } from "@/components/admin/status-select";
import { eventStatusSelectOptions, statusControlStyles } from "@/features/events/admin/components/status-control-styles";
import { useEventReviewStatus } from "@/features/events/admin/components/use-event-review-status";
import type { EventReviewStatus } from "@/features/events/model/review-status";

/** 행사 수정 페이지 헤더의 검수 상태 드롭다운. 오류 발생 시 컨트롤 직하단에 인라인 경고를 표시한다. */
export function StatusControls({ id, title, current }: { id: string; title: string; current: EventReviewStatus }) {
  const { status, isPending, error, changeStatus } = useEventReviewStatus(id, current);

  return (
    <div className="flex flex-col items-end">
      <AdminStatusSelect
        value={status}
        options={eventStatusSelectOptions}
        onChange={changeStatus}
        itemTitle={title}
        isPending={isPending}
        align="right"
      />
      {error !== null && (
        <p role="alert" className={statusControlStyles.errorBoxHeader}>
          {error}
        </p>
      )}
    </div>
  );
}
