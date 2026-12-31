"use client";

import { Trash2 } from "lucide-react";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { adminDeleteIconButtonClassName } from "@/components/admin/delete-icon-button-styles";
import { getButtonClassName } from "@/components/ui/button-styles";
import { ConfirmDialog, ConfirmDialogActions } from "@/components/ui/confirm-dialog";
import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { iconProps } from "@/components/ui/icon";
import { deleteEventAction } from "@/features/events/admin/actions";

interface EventDeletionTarget {
  id: string;
  title: string;
}

/**
 * 행사 삭제 확인 창 트리거.
 * 목록 행·카드에서는 분리된 삭제 아이콘(`variant="icon"`), 수정 페이지 하단 위험 구역에서는 `secondary` 버튼(`variant="button"`)을 쓴다.
 */
export function EventDeleteControl({
  event,
  variant = "button",
}: {
  event: EventDeletionTarget;
  variant?: "button" | "icon";
}) {
  const isIconTrigger = variant === "icon";

  return (
    <ConfirmDialog
      triggerLabel={isIconTrigger ? `${event.title} 삭제` : "삭제"}
      triggerContent={isIconTrigger ? <Trash2 {...iconProps} size={18} /> : undefined}
      triggerTitle={isIconTrigger ? "삭제" : undefined}
      triggerClassName={isIconTrigger ? adminDeleteIconButtonClassName : `${getButtonClassName({ variant: "secondary" })} shrink-0`}
      title={`${event.title} 삭제`}
      description="삭제한 행사는 복구할 수 없으며, 연결된 출처 기록과 운영 회차도 함께 삭제됩니다. 같은 행사가 다시 수집되지 않도록 재수집 제외 목록에 저장됩니다."
    >
      <AdminActionForm action={deleteEventAction} className="space-y-3">
        <input type="hidden" name="id" value={event.id} />
        <input type="hidden" name="confirmation" value="delete" />
        <ConfirmDialogActions>
          <FormSubmitButton idleLabel="행사 삭제" pendingLabel="삭제 중…" className={getButtonClassName({ variant: "danger" })} />
        </ConfirmDialogActions>
      </AdminActionForm>
    </ConfirmDialog>
  );
}
