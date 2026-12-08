import type { Metadata } from "next";
import { EventCard } from "@/features/events/components/event-card";
import { toEventListItem } from "@/features/events/model/event-list";
import { getAllPublicEvents } from "@/features/events/queries";
import { MapScreen } from "@/features/map/components/map-screen";
import { placeMapPinId, selectEventMapPlaces, toEventMapPins, toPlaceMapPins } from "@/features/map/model/map-pins";
import { PlaceMapCard } from "@/features/places/components/place-map-card";
import { selectActivityPlaces } from "@/features/places/model/activity";
import { getPublicPlaces } from "@/features/places/queries";
import { getNaverMapClientId } from "@/lib/env";

// 화면 내용 대부분이 지도(스크립트)라 검색 결과에 올리지 않는다. 행사 상세·목록·월별 페이지가 검색을 맡는다(2026-11-16).
export const metadata: Metadata = {
  title: "지도",
  description: "속초에서 지금 열리는 행사와 가볼만한 곳을 지도에서 찾아보세요.",
  alternates: { canonical: "/map" },
  robots: { index: false, follow: true },
};

// 정적 생성(SSG) + 관리자 온디맨드 갱신. 정적 생성 이후 종료·마감된 행사는 MapView가 브라우저 현재 시각으로 핀에서 뺀다(2026-12-08).
export default async function MapPage() {
  const [events, places] = await Promise.all([getAllPublicEvents(), getPublicPlaces()]);
  const renderedAt = new Date().toISOString();
  const eventPlaces = selectEventMapPlaces(events);
  const activityPlaces = selectActivityPlaces(places);
  // 카드는 목록과 같은 EventCard를 넘긴다. 상세 전용 필드는 빼고, 종료·NEW 표시는 카드가 브라우저 시각으로 다시 계산한다(2026-12-08).
  const cards = {
    ...Object.fromEntries(eventPlaces.flatMap((place) => place.events).map((event) => [event.slug, <EventCard key={event.slug} event={toEventListItem(event)} contentSource="event_map" renderedAt={renderedAt} />])),
    ...Object.fromEntries(activityPlaces.map((place) => [placeMapPinId(place.slug), <PlaceMapCard key={place.slug} place={place} />])),
  };
  return (
    <MapScreen
      pins={toEventMapPins(eventPlaces)}
      placePins={toPlaceMapPins(activityPlaces)}
      cards={cards}
      clientId={getNaverMapClientId()}
      renderedAt={renderedAt}
    />
  );
}
