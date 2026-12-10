import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { getButtonClassName } from "@/components/ui/button-styles";
import { formFieldLabelClassName } from "@/components/ui/form-styles";
import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { importEventCandidateAction } from "@/features/events/admin/candidate/actions";
import { requireAdmin } from "@/lib/auth/admin";

const example = JSON.stringify({
  title: "확인된 행사명", summary: null, description: null, category: null, audiences: [],
  eventStartAt: null, eventEndAt: null, operatingHours: null, applicationStartAt: null,
  applicationEndAt: null, locationName: null, address: null, latitude: null, longitude: null,
  priceText: null, isFree: null, organizer: null, contact: null, officialUrl: null,
  applicationUrl: null, imageUrl: null, sourceName: "공식 출처 기관", sourceUrl: "https://example.com/original",
}, null, 2);

export default async function ImportCandidatePage() {
  const admin = await requireAdmin();
  return (
    <AdminShell email={admin.email} current="events">
      {/* 버튼 이름과 같은 제목을 쓰고, 입력 규칙은 행사 등록 폼처럼 카드 안 안내 상자에 둔다(2026-12-10 사용자 피드백: 이 화면만 모양이 달랐음). */}
      <AdminPageHeader title="후보 JSON 등록" back={{ href: "/admin", label: "행사 목록" }} />
      <AdminActionForm action={importEventCandidateAction} className="space-y-5 rounded-card bg-surface p-5 ring-1 ring-line sm:p-8">
        <div className="space-y-1 rounded-card bg-primary-subtle px-4 py-3 text-label leading-6 text-primary-text">
          <p>수집 작업이 만든 행사 후보(EventCandidate) JSON을 붙여 넣습니다. 등록 결과는 항상 검수 대기이고, 운영자가 보완한 뒤에만 공개할 수 있습니다.</p>
          <p>확인할 수 없는 값은 추측하지 말고 `null`로 두세요. `sourceUrl`은 기관 대표 홈이 아닌 행사별 공식 원문, `officialUrl`은 공식 안내, `applicationUrl`은 직접 신청·예매 주소입니다.</p>
          <p>`imageUrl`에 공식 포스터의 직접 URL을 넣으면 JPG·PNG·WebP를 받아 WebP로 최적화한 뒤 서비스 저장소에 등록합니다.</p>
        </div>
        {/* JSON을 붙여 넣는 칸이라 코드 편집기처럼 어두운 바탕과 고정폭 글꼴을 쓴다. 글자는 다른 입력창처럼 16px(2026-11-07). */}
        <label className={formFieldLabelClassName}>후보 JSON<textarea required name="candidateJson" defaultValue={example} rows={24} spellCheck={false} className="mt-2 w-full rounded-control border border-line-input bg-content-strong p-4 font-mono text-body text-on-primary" /></label>
        <FormSubmitButton idleLabel="검수 대기로 등록" pendingLabel="등록 중…" className={getButtonClassName({ variant: "primary", size: "lg" })} />
      </AdminActionForm>
    </AdminShell>
  );
}
