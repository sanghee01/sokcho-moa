import { notFound } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { getAdminResultMessage } from "@/components/admin/admin-result";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { HomeFeaturedToggle } from "@/features/places/admin/components/home-featured-toggle";
import { PlaceForm } from "@/features/places/admin/components/place-form";
import { canTurnOnHomeFeatured } from "@/features/places/model/home-featured-places";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminHomeFeaturedPlaceCount, getAdminPlace } from "@/features/places/admin/queries";
import { firstSearchParam } from "@/lib/search-params";

export default async function EditPlacePage({ params, searchParams }: PageProps<"/admin/places/[id]">) {
  const idPromise = params.then(({ id }) => id);
  const [admin, row, homeFeaturedCount, query] = await Promise.all([
    requireAdmin(),
    idPromise.then(getAdminPlace),
    getAdminHomeFeaturedPlaceCount(),
    searchParams,
  ]);
  if (!row) notFound();
  // "홈 노출"은 폼 저장과 따로 바로 바뀐다(목록과 같은 버튼, 2026-12-10). 폼 저장은 이 값을 건드리지 않는다.
  const homeFeaturedToggle = <HomeFeaturedToggle id={row.id} placeName={row.name} initialFeatured={row.home_featured} canTurnOn={canTurnOnHomeFeatured(homeFeaturedCount)} />;
  return <AdminShell email={admin.email} current="places"><AdminPageHeader title="장소 수정" back={{ href: "/admin?tab=places", label: "장소 목록" }} actions={homeFeaturedToggle} /><ActionFeedback message={getAdminResultMessage(firstSearchParam(query.result))} /><PlaceForm row={row} /></AdminShell>;
}
