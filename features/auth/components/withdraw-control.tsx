"use client";

import { useActionState } from "react";
import { getButtonClassName } from "@/components/ui/button-styles";
import { ConfirmDialog, ConfirmDialogActions } from "@/components/ui/confirm-dialog";
import { formErrorMessageClassName } from "@/components/ui/form-styles";
import { textLinkClassName } from "@/components/ui/link-styles";
import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { withdrawVisitorAction } from "@/features/auth/actions";
import { initialFormActionState } from "@/lib/action-state";

// 로그아웃 옆에 두되 눈에 덜 띄게 글자만 둔다. 누르는 높이는 44px다.
const triggerClassName = "inline-flex min-h-11 items-center rounded-control px-2 text-label font-medium text-content-subtle underline decoration-line-strong underline-offset-4 hover:text-content-strong";

/** 탈퇴. 글자 링크는 확인 창을 열기만 하고, 확인 창 안의 danger 버튼이 지운다(.ai/DESIGN.md Dialog 규칙). */
export function WithdrawControl() {
  const [state, formAction] = useActionState(withdrawVisitorAction, initialFormActionState);

  return (
    <ConfirmDialog
      triggerLabel="탈퇴하기"
      triggerClassName={triggerClassName}
      title="속초모아에서 탈퇴할까요?"
      description="닉네임과 저장한 행사·장소가 바로 지워지고 되돌릴 수 없어요."
    >
      <form action={formAction} className="space-y-3">
        <ConfirmDialogActions>
          <FormSubmitButton idleLabel="탈퇴하기" pendingLabel="탈퇴하는 중…" className={getButtonClassName({ variant: "danger" })} />
        </ConfirmDialogActions>
        {state.error !== null && (
          <div role="alert">
            <p className={formErrorMessageClassName}>{state.error}</p>
            {/* 서버 설정 문제면 다시 눌러도 같다. 탈퇴할 길이 막히지 않게 문의로 가는 길을 둔다(2026-12-04 리뷰). */}
            <a href="/contact" className={textLinkClassName}>계속 안 되면 문의하기</a>
          </div>
        )}
      </form>
    </ConfirmDialog>
  );
}
