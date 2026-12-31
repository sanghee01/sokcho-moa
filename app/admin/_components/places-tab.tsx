import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button-styles";
import { getFilterChipClassName } from "@/components/ui/filter-chip-styles";
import { TransitionLink } from "@/components/ui/transition-link";
import { HomeFeaturedToggle } from "@/features/places/admin/components/home-featured-toggle";
import { getAdminPlaces } from "@/features/places/admin/queries";
import { activityCategoryLabels, isActivityCategory } from "@/features/places/model/activity";
import { HOME_FEATURED_FILTER, HOME_FEATURED_PLACE_LIMIT, HOME_FEATURED_PLACES_TITLE, canTurnOnHomeFeatured } from "@/features/places/model/home-featured-places";

/** 관리자 대시보드의 "장소" 탭. 행사 상세의 주변 명소 구역을 뺀 뒤(2026-11-21) 방문자에게는 가볼만한 곳 분류가 있는 장소만 보인다. */
export async function AdminPlacesTab({ isHomeFeaturedOnly }: { isHomeFeaturedOnly: boolean }) {
  const places = await getAdminPlaces();
  // 홈 "요즘 속초 가볼만한 곳"에 먼저 실을 장소(2026-12-10). 4곳이 차면 꺼진 곳은 켜지 못하게 막는다.
  const homeFeaturedCount = places.filter((row) => row.home_featured).length;
  const canTurnOn = canTurnOnHomeFeatured(homeFeaturedCount);
  const shownPlaces = isHomeFeaturedOnly ? places.filter((row) => row.home_featured) : places;
  // 행사 검수 상태 필터와 같은 칩 줄이고, 고른 보기는 주소(?filter=home-featured)에 남긴다(2026-12-11 사용자 결정).
  const viewFilters = [
    { href: "/admin?tab=places", label: "전체", count: places.length, isSelected: !isHomeFeaturedOnly },
    { href: `/admin?tab=places&filter=${HOME_FEATURED_FILTER}`, label: "홈 노출", count: homeFeaturedCount, isSelected: isHomeFeaturedOnly },
  ];
  return (
    <section aria-labelledby="admin-places-title">
      {/* 등록 버튼은 각 탭 안에만 둔다(2026-12-09 사용자 결정). 이 화면의 primary다. */}
      <AdminPageHeader title={`장소 ${places.length}곳`} titleId="admin-places-title" actions={<TransitionLink href="/admin/places/new" showPendingIndicator={false} className={getButtonClassName({ variant: "primary" })}>장소 등록</TransitionLink>} />
      <nav aria-label="장소 보기" className="mb-2 flex flex-wrap gap-x-2">
        {viewFilters.map((filter) => (
          <TransitionLink
            key={filter.label}
            href={filter.href}
            showPendingIndicator={false}
            aria-current={filter.isSelected ? "page" : undefined}
            className="group inline-flex min-h-11 items-center"
          >
            <span className={`${getFilterChipClassName(filter.isSelected)} gap-1.5`}>
              {filter.label}
              <span className="tabular-nums">{filter.count.toLocaleString("ko-KR")}</span>
            </span>
          </TransitionLink>
        ))}
      </nav>
      <p className="mb-4 text-label text-content-muted">
        <span className="font-semibold text-content-strong">홈 노출 {homeFeaturedCount}/{HOME_FEATURED_PLACE_LIMIT}</span>
        {" · "}
        {canTurnOn
          ? `켠 곳은 홈 "${HOME_FEATURED_PLACES_TITLE}"에 먼저 보입니다. 공개·정상 운영 중인 곳만 보이고, 빈 자리는 사진 있는 곳으로 채웁니다.`
          : `${HOME_FEATURED_PLACE_LIMIT}곳이 다 찼습니다. 다른 곳을 켜려면 먼저 하나를 끄세요.`}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shownPlaces.map((row) => (
          // 카드 안에 링크와 별을 따로 둔다. 링크 안에 버튼을 넣으면 누르는 곳이 겹친다.
          <div key={row.id} className="flex items-start gap-2 rounded-card bg-surface p-4 pr-2 ring-1 ring-line">
            <TransitionLink href={`/admin/places/${row.id}`} className="-m-1 min-w-0 flex-1 rounded-control p-1 hover:text-primary-text">
              <p className="text-caption font-bold text-primary-text">{row.category}</p>
              <p className="mt-1 font-bold">{row.name}</p>
              {/* 공개여도 분류가 없으면 방문자 화면 어디에도 나오지 않아, 관리자가 공개된 줄 착각하지 않게 함께 적는다. */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {!row.is_published ? (
                  <Badge tone="muted" dot>비공개</Badge>
                ) : isActivityCategory(row.activity_category) ? (
                  <>
                    <Badge tone="success" dot>공개</Badge>
                    <span className="text-caption text-content-subtle">· {activityCategoryLabels[row.activity_category]}</span>
                  </>
                ) : (
                  <>
                    <Badge tone="primary" dot>분류 없음</Badge>
                    <span className="text-caption text-content-subtle">사이트 미노출</span>
                  </>
                )}
              </div>
            </TransitionLink>
            <HomeFeaturedToggle id={row.id} placeName={row.name} initialFeatured={row.home_featured} canTurnOn={canTurnOn} />
          </div>
        ))}
      </div>
      {shownPlaces.length === 0 && <p className="rounded-card bg-surface px-4 py-12 text-center text-content-subtle ring-1 ring-line">홈 노출을 켠 장소가 없습니다.</p>}
    </section>
  );
}
