import { HomeSection } from "@/components/layout/home-section";
import { PlaceCard } from "@/features/places/components/place-card";
import { ACTIVITY_LIST_PATH } from "@/features/places/model/activity";
import { HOME_FEATURED_PLACES_TITLE } from "@/features/places/model/home-featured-places";
import type { ActivityPlace } from "@/features/places/model/place";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 홈의 "요즘 속초 가볼만한 곳"(2026-12-09 홈 개편, 2026-12-10 명세 v1 2-3). 장소는 selectHomeFeaturedPlaces가 고른다.
 * 모바일(md 미만)은 가로로 밀어 보는 한 줄이다. 카드 폭 140px, 다음 카드가 잘려 보여 더 있다는 걸 알린다.
 * 줄은 화면 끝까지 닿게 좌우 여백 밖으로 넓히고(-mx), 첫 카드는 여백 안쪽에서 시작한다(px). md 이상은 4열 격자다.
 * 카드마다 링크라 Tab으로 차례로 가고, 초점이 간 카드는 브라우저가 보이게 밀어 준다.
 */
export function HomeFeaturedPlaces({ places }: { places: ActivityPlace[] }) {
  return (
    <HomeSection
      titleId="home-featured-places-title"
      title={HOME_FEATURED_PLACES_TITLE}
      viewAll={{ href: ACTIVITY_LIST_PATH, label: "속초 가볼만한 곳 전체 보기", data: analyticsData("home_view_all_clicked", { home_section: "featured_places" }) }}
    >
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0 md:pb-0">
        {places.map((place) => (
          <li key={place.id} className="w-35 shrink-0 md:w-auto">
            <PlaceCard place={place} contentSource="home_featured_places" />
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
