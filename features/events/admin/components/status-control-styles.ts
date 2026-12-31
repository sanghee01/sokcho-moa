import type { StatusSelectOption } from "@/components/admin/status-select";
import { eventReviewStatusLabels, type EventReviewStatus } from "@/features/events/model/review-status";

// 행사 검수 상태 드롭다운 옵션과 인라인 오류 박스 스타일(.ai/DESIGN.md Components > AdminStatusSelect, 2026-12-31).
export const eventStatusSelectOptions: readonly StatusSelectOption<EventReviewStatus>[] = [
  { value: "published", label: eventReviewStatusLabels.published, tone: "success" },
  { value: "pending", label: eventReviewStatusLabels.pending, hint: "(비공개)", tone: "primary" },
  { value: "rejected", label: eventReviewStatusLabels.rejected, tone: "danger" },
];

export const statusControlStyles = {
  actionCell: "whitespace-nowrap px-4 py-3 align-top",
  errorBox: "mt-2 rounded-control bg-danger-subtle px-3 py-2 text-caption text-danger",
  errorBoxTable: "ml-auto mt-2 max-w-52 whitespace-normal rounded-control bg-danger-subtle px-3 py-2 text-left text-caption text-danger",
  errorBoxHeader: "mt-2 max-w-72 rounded-control bg-danger-subtle px-3 py-2 text-caption text-danger",
} as const;
