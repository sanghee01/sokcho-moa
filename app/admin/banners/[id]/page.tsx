import { notFound } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { getAdminResultMessage } from "@/components/admin/admin-result";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { HomeBannerForm } from "@/features/banners/admin/components/home-banner-form";
import { getAdminHomeBanner } from "@/features/banners/admin/queries";
import { requireAdmin } from "@/lib/auth/admin";
import { firstSearchParam } from "@/lib/search-params";

export default async function EditHomeBannerPage({ params, searchParams }: PageProps<"/admin/banners/[id]">) {
  const idPromise = params.then(({ id }) => id);
  const [admin, row, query] = await Promise.all([
    requireAdmin(),
    idPromise.then(getAdminHomeBanner),
    searchParams,
  ]);
  if (!row) notFound();
  return <AdminShell email={admin.email} current="banners"><AdminPageHeader title="배너 수정" back={{ href: "/admin?tab=banners", label: "배너 목록" }} /><ActionFeedback message={getAdminResultMessage(firstSearchParam(query.result))} /><HomeBannerForm row={row} /></AdminShell>;
}
