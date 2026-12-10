import { ActionFeedback } from "@/components/admin/action-feedback";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { getAdminSectionOfTab, isAdminTab } from "@/app/admin/_components/admin-sections";
import { AdminBannersTab } from "@/app/admin/_components/banners-tab";
import { AdminEventsTab } from "@/app/admin/_components/events-tab";
import { AdminExclusionsTab } from "@/app/admin/_components/exclusions-tab";
import { AdminNoticesTab } from "@/app/admin/_components/notices-tab";
import { AdminPlacesTab } from "@/app/admin/_components/places-tab";
import { AdminFeedbackTab, AdminReportsTab } from "@/app/admin/_components/submission-tabs";
import { getAdminResultMessage } from "@/components/admin/admin-result";
import { isEventReviewStatus } from "@/features/events/model/review-status";
import { HOME_FEATURED_FILTER } from "@/features/places/model/home-featured-places";
import { requireAdmin } from "@/lib/auth/admin";
import { firstSearchParam } from "@/lib/search-params";

// 이 페이지는 주소(?tab, ?status, ?page, 장소 탭의 ?filter)를 해석하고 탭을 고르기만 한다. 각 탭은 _components에서 자기 데이터를 조회한다(2026-11-06).
// 메뉴는 AdminShell이 그린다(admin-nav.tsx, 2026-12-09).

function parsePage(value?: string) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const [admin, query] = await Promise.all([
    requireAdmin(),
    searchParams,
  ]);
  const [tab, status, page, result, filter] = (["tab", "status", "page", "result", "filter"] as const)
    .map((name) => firstSearchParam(query[name]));
  const selectedTab = isAdminTab(tab) ? tab : "events";
  const feedbackMessage = getAdminResultMessage(result);

  return (
    <AdminShell email={admin.email} current={getAdminSectionOfTab(selectedTab)}>
      <ActionFeedback message={feedbackMessage} />

      {selectedTab === "events" && (
        <AdminEventsTab status={isEventReviewStatus(status) ? status : undefined} requestedPage={parsePage(page)} />
      )}
      {selectedTab === "exclusions" && <AdminExclusionsTab />}
      {selectedTab === "reports" && <AdminReportsTab />}
      {selectedTab === "feedback" && <AdminFeedbackTab />}
      {selectedTab === "places" && <AdminPlacesTab isHomeFeaturedOnly={filter === HOME_FEATURED_FILTER} />}
      {selectedTab === "notices" && <AdminNoticesTab />}
      {selectedTab === "banners" && <AdminBannersTab />}
    </AdminShell>
  );
}
