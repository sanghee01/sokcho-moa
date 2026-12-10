import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { EventCollectionExclusionList } from "@/features/events/admin/components/exclusion-list";
import { getAdminEventCollectionExclusions } from "@/features/events/admin/queries";

/** 관리자 대시보드의 "재수집 제외" 화면. 메뉴가 아니라 행사 탭의 버튼으로 들어오므로 맨 위에 행사 목록으로 돌아가는 링크를 둔다(2026-12-10 사용자 결정). */
export async function AdminExclusionsTab() {
  const exclusions = await getAdminEventCollectionExclusions();
  return (
    <section aria-labelledby="admin-event-exclusions-title">
      <AdminPageHeader
        title={`재수집 제외 ${exclusions.length}건`}
        titleId="admin-event-exclusions-title"
        description="삭제한 행사는 아래 식별 정보와 일치하면 수집·등록 과정에서 다시 추가되지 않습니다."
        back={{ href: "/admin", label: "행사 목록" }}
      />
      <EventCollectionExclusionList exclusions={exclusions} />
    </section>
  );
}
