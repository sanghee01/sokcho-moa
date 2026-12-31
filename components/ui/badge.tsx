import type { ReactNode } from "react";

export type BadgeTone = "primary" | "danger" | "success" | "neutral" | "muted";

// 배지 규칙의 원본은 .ai/DESIGN.md의 "행사 상태의 색"과 Components > Badge다.
const badgeClassNamesByTone: Record<BadgeTone, string> = {
  primary: "bg-primary-subtle text-primary-text",
  danger: "bg-danger-subtle text-danger",
  success: "bg-success-subtle text-success",
  neutral: "bg-surface text-content-muted ring-1 ring-inset ring-line-strong",
  muted: "bg-surface-muted text-content-subtle",
};

const badgeDotClassNamesByTone: Record<BadgeTone, string> = {
  primary: "bg-primary",
  danger: "bg-danger",
  success: "bg-success",
  neutral: "bg-content-muted",
  muted: "bg-content-subtle",
};

export function Badge({ tone, dot = false, children }: { tone: BadgeTone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-badge px-2 py-0.5 text-caption font-medium ${badgeClassNamesByTone[tone]}`}>
      {Boolean(dot) && <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${badgeDotClassNamesByTone[tone]}`} />}
      {children}
    </span>
  );
}
