import { notFound } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { getAdminResultMessage } from "@/components/admin/admin-result";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { PlaceForm } from "@/features/places/admin/components/place-form";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminPlace } from "@/features/places/admin/queries";
import { firstSearchParam } from "@/lib/search-params";

export default async function EditPlacePage({ params, searchParams }: PageProps<"/admin/places/[id]">) {
  const idPromise = params.then(({ id }) => id);
  const [admin, row, query] = await Promise.all([
    requireAdmin(),
    idPromise.then(getAdminPlace),
    searchParams,
  ]);
  if (!row) notFound();
  return <AdminShell email={admin.email} current="places"><AdminPageHeader title="장소 수정" back={{ href: "/admin?tab=places", label: "장소 목록" }} /><ActionFeedback message={getAdminResultMessage(firstSearchParam(query.result))} /><PlaceForm row={row} /></AdminShell>;
}
