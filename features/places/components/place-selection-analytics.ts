import type { ActivityPlace } from "@/features/places/model/place";
import { analyticsData, type AnalyticsEventParams } from "@/lib/analytics/events";

type PlaceContentSource = Extract<AnalyticsEventParams["select_content"], { content_type: "place" }>["content_source"];

export function placeSelectionAnalytics(place: ActivityPlace, contentSource: PlaceContentSource) {
  const category = { content_type: "place", place_category: place.activityCategory } as const;
  return contentSource === "event_nearby_places"
    ? analyticsData("select_content", { ...category, item_id: place.slug, content_source: contentSource })
    : analyticsData("select_content", { ...category, content_id: place.slug, content_source: contentSource });
}
