import { ActivityPlaceRow, activityPlaceListClassName } from "@/features/places/components/activity-place-row";
import type { ActivityPlace } from "@/features/places/model/place";

/** 홈의 "요즘 많이 찾는 가볼만한 곳"(2026-12-09 홈 개편). 가볼만한 곳 목록과 같은 줄 모양이고, 줄마다 장소 상세로 간다. */
export function HomeFeaturedPlaces({ places }: { places: ActivityPlace[] }) {
  return (
    <ul className={activityPlaceListClassName}>
      {places.map((place) => <ActivityPlaceRow key={place.id} place={place} contentSource="home_featured_places" />)}
    </ul>
  );
}
