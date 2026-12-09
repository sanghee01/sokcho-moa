import type { Event } from "@/features/events/model/event";
import { selectActivityPlaces } from "@/features/places/model/activity";
import type { Place } from "@/features/places/model/place";

/** 본문 링크가 가리키는 행사·장소의 slug → 분야. GA select_content의 event_category·place_category에 쓴다. 표에 없는 링크는 글자로만 보인다. */
export interface BlogLinkCategories {
  events: ReadonlyMap<string, string>;
  places: ReadonlyMap<string, string>;
}

/**
 * 공개 행사·장소에서 본문 링크의 분야 표를 만든다. 장소는 목록·사이트맵과 같은 selectActivityPlaces로 골라
 * 운영을 끝낸 곳은 링크하지 않는다. 공개 조건의 원본은 features/events·places의 조회와 model 함수 한 곳이다(2026-12-09 리뷰).
 */
export function buildBlogLinkCategories(events: readonly Event[], places: readonly Place[]): BlogLinkCategories {
  return {
    events: new Map(events.map((event) => [event.slug, event.category])),
    places: new Map(selectActivityPlaces(places).map((place) => [place.slug, place.activityCategory])),
  };
}
