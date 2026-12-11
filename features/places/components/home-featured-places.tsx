import { HomeSection } from "@/components/layout/home-section";
import { PlaceCard } from "@/features/places/components/place-card";
import { ACTIVITY_LIST_PATH } from "@/features/places/model/activity";
import { HOME_FEATURED_PLACES_TITLE } from "@/features/places/model/home-featured-places";
import type { ActivityPlace } from "@/features/places/model/place";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 홈의 "요즘 속초 가볼만한 곳"(2026-12-09 홈 개편, 2026-12-10 명세 v1 2-3). 장소는 selectHomeFeaturedPlaces가 고른다.
 * 모바일(md 미만)은 2×2 격자, md 이상은 4열 격자다. 간격은 행사 구역 격자(grid-cols-2 gap-x-3 gap-y-5)와 맞춘다.
 * 2026-12-11 오너 결정: 홈은 요약 화면이라 가로로 밀어 보는 한 줄 대신 4곳을 숨김없이 한눈에 보인다.
 */
export function HomeFeaturedPlaces({ places }: { places: ActivityPlace[] }) {
  return (
    <HomeSection
      titleId="home-featured-places-title"
      title={HOME_FEATURED_PLACES_TITLE}
      viewAll={{ href: ACTIVITY_LIST_PATH, label: "속초 가볼만한 곳 전체 보기", data: analyticsData("home_view_all_clicked", { home_section: "featured_places" }) }}
    >
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-4 md:gap-6">
        {places.map((place) => (
          <li key={place.id}>
            <PlaceCard place={place} contentSource="home_featured_places" />
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
