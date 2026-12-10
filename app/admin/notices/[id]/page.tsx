import { notFound } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { getAdminResultMessage } from "@/components/admin/admin-result";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { NoticeForm } from "@/features/notices/admin/components/notice-form";
import { getAdminNotice } from "@/features/notices/admin/queries";
import { requireAdmin } from "@/lib/auth/admin";
import { firstSearchParam } from "@/lib/search-params";

export default async function EditNoticePage({ params, searchParams }: PageProps<"/admin/notices/[id]">) {
  const idPromise = params.then(({ id }) => id);
  const [admin, row, query] = await Promise.all([
    requireAdmin(),
    idPromise.then(getAdminNotice),
    searchParams,
  ]);
  if (!row) notFound();
  return <AdminShell email={admin.email} current="notices"><AdminPageHeader title="공지 수정" back={{ href: "/admin?tab=notices", label: "공지 목록" }} /><ActionFeedback message={getAdminResultMessage(firstSearchParam(query.result))} /><NoticeForm row={row} /></AdminShell>;
}
