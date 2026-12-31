"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";
import { useOptimistic, useState, useTransition } from "react";
import { adminDeleteIconButtonClassName } from "@/components/admin/delete-icon-button-styles";
import { AdminStatusSelect } from "@/components/admin/status-select";
import {
  isSubmissionReviewDecision,
  submissionStatusSelectOptions,
  type SubmissionReviewDecision,
  type SubmissionReviewStatus,
} from "@/components/admin/submission-review-status";
import { ConfirmDialog, ConfirmDialogActions, ConfirmDialogButton } from "@/components/ui/confirm-dialog";
import { iconProps } from "@/components/ui/icon";
import type { ButtonActionResult } from "@/lib/action-state";
import { formatSeoulDateTime } from "@/lib/seoul-time";
import { toSafeHttpUrl } from "@/lib/url";

export interface SubmissionReviewCardData {
  id: string;
  title: string;
  body: string;
  linkUrl: string | null;
  imageUrl?: string | null;
  reviewStatus: SubmissionReviewStatus;
  createdAt: string;
}

type SubmissionKind = "event_report" | "site_feedback";

// 목적어 조사는 받침에 따라 달라서("제보를", "의견을") 계산하지 않고 완성된 말로 둔다.
// 예전에는 noun 뒤에 "을"을 붙여 "제보을"로 보였다(2026-11-07).
const kindMeta: Record<SubmissionKind, { noun: string; objectNoun: string; linkLabel: string }> = {
  event_report: { noun: "제보", objectNoun: "제보를", linkLabel: "제보 링크" },
  site_feedback: { noun: "의견", objectNoun: "의견을", linkLabel: "관련 링크" },
};

/**
 * 방문자 제보·의견 검토 카드. 어떤 action으로 상태를 바꾸고 지울지는 화면을 조립하는 쪽(app/admin)이 넘긴다.
 * 공용 컴포넌트가 feature의 action을 직접 import하지 않게 하려는 것이다.
 */
export function SubmissionReviewCard({
  submission,
  kind,
  setReviewStatus,
  deleteSubmission: deleteAction,
}: {
  submission: SubmissionReviewCardData;
  kind: SubmissionKind;
  setReviewStatus: (input: { id: string; status: SubmissionReviewDecision }) => Promise<ButtonActionResult<{ status: SubmissionReviewStatus }>>;
  deleteSubmission: (input: { id: string }) => Promise<ButtonActionResult>;
}) {
  const [confirmedStatus, setConfirmedStatus] = useState(submission.reviewStatus);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(
    confirmedStatus,
    (_, nextStatus: SubmissionReviewStatus) => nextStatus,
  );
  const [isPending, startTransition] = useTransition();
  const [isDeleted, setIsDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const labels = kindMeta[kind];
  // 빈 문자열과 http·https 외 스킴은 첨부·링크가 없는 것으로 본다(2026-12-14).
  const imageUrl = toSafeHttpUrl(submission.imageUrl);
  const linkUrl = toSafeHttpUrl(submission.linkUrl);

  function handleStatusChange(nextStatus: SubmissionReviewStatus) {
    if (!isSubmissionReviewDecision(nextStatus)) return;
    setError(null);
    startTransition(async () => {
      setOptimisticStatus(nextStatus);
      try {
        const result = await setReviewStatus({ id: submission.id, status: nextStatus });
        if (result.error !== null) {
          setError(result.error);
          return;
        }
        setConfirmedStatus(result.status);
      } catch {
        setError("상태를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      }
    });
  }

  function deleteSubmission() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await deleteAction({ id: submission.id });
        if (result.error !== null) {
          setError(result.error);
          return;
        }
        setIsDeleted(true);
      } catch {
        setError(`${labels.objectNoun} 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.`);
      }
    });
  }

  if (isDeleted) return null;

  return (
    <article className="rounded-card bg-surface p-5 ring-1 ring-line" aria-busy={isPending}>
      <h3 className="min-w-0 break-keep text-title-3 text-content-strong">{submission.title}</h3>
      <p className="mt-3 whitespace-pre-line leading-7 text-content">{submission.body}</p>
      {imageUrl !== null && (
        <a href={imageUrl} target="_blank" rel="noopener noreferrer" className="mt-4 block w-fit overflow-hidden rounded-card ring-1 ring-line hover:ring-primary">
          <Image
            src={imageUrl}
            alt={`${submission.title} 첨부 이미지`}
            width={640}
            height={360}
            unoptimized
            className="h-auto max-h-80 w-auto max-w-full object-contain"
          />
          <span className="block bg-surface-subtle px-3 py-2 text-center text-caption font-bold text-content-muted">첨부 이미지 크게 보기 <span className="sr-only">(새 창)</span></span>
        </a>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-label">
        {linkUrl !== null && <a href={linkUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-primary-text underline underline-offset-4">{labels.linkLabel} <span className="sr-only">(새 창)</span></a>}
        <time className="text-content-subtle" dateTime={submission.createdAt}>{formatSeoulDateTime(new Date(submission.createdAt))}</time>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
        <AdminStatusSelect
          value={optimisticStatus}
          options={submissionStatusSelectOptions}
          onChange={handleStatusChange}
          itemTitle={submission.title}
          isPending={isPending}
          align="left"
        />
        <ConfirmDialog
          triggerLabel={`${submission.title} 삭제`}
          triggerContent={<Trash2 {...iconProps} size={18} />}
          triggerTitle="삭제"
          triggerDisabled={isPending}
          triggerClassName={adminDeleteIconButtonClassName}
          title={`${submission.title} 삭제`}
          description={`이 ${labels.objectNoun} 삭제하면 복구할 수 없습니다.`}
        >
          <ConfirmDialogActions>
            <ConfirmDialogButton variant="danger" onConfirm={deleteSubmission}>{labels.noun} 삭제</ConfirmDialogButton>
          </ConfirmDialogActions>
        </ConfirmDialog>
      </div>
      {error !== null && (
        <p role="alert" className="mt-2 rounded-control bg-danger-subtle px-3 py-2 text-caption text-danger">
          {error}
        </p>
      )}
    </article>
  );
}
