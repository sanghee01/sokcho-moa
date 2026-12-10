import { TransitionLink } from "@/components/ui/transition-link";
import {
  adminContentSections,
  adminInboxSections,
  adminTabHref,
  type AdminSection,
} from "@/app/admin/_components/admin-sections";
import { getPendingSiteFeedbackCount } from "@/features/feedback/admin/queries";
import { getPendingEventReportCount } from "@/features/reports/admin/queries";

// 알약 탭(.ai/DESIGN.md Tabs): 높이 44px, 선택된 탭은 primary로 채운다.
function getAdminNavLinkClassName(isCurrent: boolean) {
  return `inline-flex min-h-11 items-center gap-2 rounded-control px-4 text-label font-semibold ${isCurrent ? "bg-primary text-on-primary" : "text-content hover:bg-surface-subtle"}`;
}

function AdminNavLink({ section, label, current, pendingCount }: {
  section: AdminSection;
  label: string;
  current: AdminSection;
  pendingCount?: number | null;
}) {
  const isCurrent = section === current;
  const hasPending = typeof pendingCount === "number" && pendingCount > 0;
  return (
    <li>
      <TransitionLink
        href={adminTabHref(section)}
        prefetch={false}
        showPendingIndicator={false}
        aria-current={isCurrent ? "page" : undefined}
        className={getAdminNavLinkClassName(isCurrent)}
      >
        {label}
        {hasPending === true && (
          <span className={`rounded-badge px-2 text-caption font-semibold tabular-nums ${isCurrent ? "bg-surface text-primary-text" : "bg-primary text-on-primary"}`}>
            {pendingCount}<span className="sr-only">건 검토 대기</span>
          </span>
        )}
      </TransitionLink>
    </li>
  );
}

/**
 * 모든 관리자 화면 위의 메뉴. 수정·등록 화면에서도 보여 목록으로 바로 돌아간다(헤더의 "대시보드" 버튼을 대신함, 2026-12-09 사용자 결정).
 * 접수 확인의 제보·의견 옆 숫자는 검토 대기 수라, 다른 탭에 있어도 새로 들어온 글을 알 수 있다.
 */
export async function AdminNav({ current }: { current: AdminSection }) {
  const [pendingReports, pendingFeedback] = await Promise.all([
    getPendingEventReportCount(),
    getPendingSiteFeedbackCount(),
  ]);
  const pendingCounts: Partial<Record<AdminSection, number | null>> = {
    reports: pendingReports,
    feedback: pendingFeedback,
  };

  return (
    // 묶음 이름은 늘 버튼 줄 위의 작은 머리말로 둔다. 버튼과 같은 줄·같은 높이에 두었더니 바탕 없는 탭처럼 보여 눌러 보게 됐다(2026-12-10 사용자 피드백).
    <nav aria-label="관리자 메뉴" className="mb-8 flex flex-col gap-4 rounded-card bg-surface p-4 ring-1 ring-line lg:flex-row lg:gap-0">
      <div className="flex flex-col gap-2 lg:pr-6">
        <p id="admin-nav-content" className="text-caption font-medium text-content-subtle">게시 관리</p>
        <ul aria-labelledby="admin-nav-content" className="flex flex-wrap gap-2">
          {adminContentSections.map((section) => (
            <AdminNavLink key={section.id} section={section.id} label={section.label} current={current} />
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-2 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
        <p id="admin-nav-inbox" className="text-caption font-medium text-content-subtle">접수 확인</p>
        <ul aria-labelledby="admin-nav-inbox" className="flex flex-wrap gap-2">
          {adminInboxSections.map((section) => (
            <AdminNavLink key={section.id} section={section.id} label={section.label} current={current} pendingCount={pendingCounts[section.id]} />
          ))}
        </ul>
      </div>
    </nav>
  );
}
