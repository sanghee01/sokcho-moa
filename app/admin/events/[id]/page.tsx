import { notFound } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { getAdminResultMessage } from "@/components/admin/admin-result";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { EventForm } from "@/features/events/admin/components/event-form";
import { StatusControls } from "@/features/events/admin/components/status-controls";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminEvent } from "@/features/events/admin/queries";
import { firstSearchParam } from "@/lib/search-params";

export default async function EditEventPage({ params, searchParams }: PageProps<"/admin/events/[id]">) {
  const idPromise = params.then(({ id }) => id);
  const [admin, row, query] = await Promise.all([
    requireAdmin(),
    idPromise.then(getAdminEvent),
    searchParams,
  ]);
  if (!row) notFound();
  // 후보 JSON 가져오기(import-actions.ts)만 result=event-imported로 이 페이지에 돌아온다. 행사 저장은 /admin으로 간다.
  const feedbackMessage = getAdminResultMessage(firstSearchParam(query.result));
  return (
    <AdminShell email={admin.email} current="events">
      <AdminPageHeader title="행사 수정" back={{ href: "/admin", label: "행사 목록" }} actions={<StatusControls id={row.id} current={row.review_status} />} />
      <ActionFeedback message={feedbackMessage} />
      <EventForm row={row} />
    </AdminShell>
  );
}
