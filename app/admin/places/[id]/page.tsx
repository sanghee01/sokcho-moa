import { notFound } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { getAdminResultMessage } from "@/components/admin/admin-result";
import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { HomeFeaturedToggle } from "@/features/places/admin/components/home-featured-toggle";
import { PlaceForm } from "@/features/places/admin/components/place-form";
import { formFieldHelpTextClassName, formFieldLabelClassName } from "@/components/ui/form-styles";
import { HOME_FEATURED_PLACE_LIMIT, HOME_FEATURED_PLACES_TITLE, canTurnOnHomeFeatured } from "@/features/places/model/home-featured-places";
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
  // "홈 노출"은 폼 저장과 따로 바로 바뀐다(목록과 같은 별, 2026-12-10). 폼 저장은 이 값을 건드리지 않는다.
  // 목록은 위의 "홈 노출 n/4" 줄이 별의 뜻을 알려 주지만 수정 화면에는 없어, 폼 라벨·도움말 스타일로 이름과 한 줄 설명을 붙인다(2026-12-11 사용자 결정).
  const homeFeatured = (
    <div className="mb-6 flex items-start gap-2">
      <HomeFeaturedToggle id={row.id} placeName={row.name} initialFeatured={row.home_featured} canTurnOn={canTurnOnHomeFeatured(homeFeaturedCount)} describedBy="home-featured-help" />
      <div className="pt-2.5">
        <p className={formFieldLabelClassName}>홈 노출</p>
        <p id="home-featured-help" className={formFieldHelpTextClassName}>켜면 홈의 &ldquo;{HOME_FEATURED_PLACES_TITLE}&rdquo;에 보여요. 공개·정상 운영 중인 곳만, 최대 {HOME_FEATURED_PLACE_LIMIT}곳</p>
      </div>
    </div>
  );
  return <AdminShell email={admin.email} current="places"><AdminPageHeader title="장소 수정" back={{ href: "/admin?tab=places", label: "장소 목록" }} /><ActionFeedback message={getAdminResultMessage(firstSearchParam(query.result))} />{homeFeatured}<PlaceForm row={row} /></AdminShell>;
}
