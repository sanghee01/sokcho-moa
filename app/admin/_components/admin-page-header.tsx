import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";

interface AdminPageBack {
  href: string;
  label: string;
}

/**
 * 관리자 화면의 제목 줄. 탭 목록, 등록·수정, 후보 JSON, 재수집 제외가 모두 이것을 쓴다.
 * 예전에는 화면마다 제목을 따로 써서 후보 JSON만 모양이 달랐다(2026-12-10 사용자 피드백).
 * back은 하위 화면 맨 위에 작게 둔다. 아래에 두면 긴 폼을 끝까지 내려야 돌아갈 수 있다(2026-12-10 사용자 결정).
 */
export function AdminPageHeader({ title, titleId, description, back, actions }: {
  title: string;
  titleId?: string;
  description?: string;
  back?: AdminPageBack;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5">
      {back !== undefined && (
        // 공개 상세 맨 위의 "목록으로" 글자 링크와 같은 모양이다(components/ui/back-to-list-link.tsx). 관리자는 뒤로 가기 기억이 필요 없어 링크만 쓴다.
        <TransitionLink
          href={back.href}
          prefetch={false}
          showPendingIndicator={false}
          className="-ml-1.5 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-control pr-2 text-label font-medium text-content-muted hover:text-content-strong"
        >
          <ChevronLeft {...iconProps} />
          {back.label}
        </TransitionLink>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id={titleId} className="text-title-2 text-content-strong">{title}</h1>
        {actions !== undefined && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {description !== undefined && <p className="mt-1 text-label leading-6 text-content-muted">{description}</p>}
    </div>
  );
}
