import type { Event } from "@/features/events/model/event";
import { isEventClosedForDiscovery } from "@/features/events/model/event-state";
import { resolveEventCoordinates, type Coordinates } from "@/features/events/model/venue";
import { selectActivityPlaces } from "@/features/places/model/activity";
import type { ActivityPlace, Place } from "@/features/places/model/place";
import { createMapSearchName, createNaverMapUrl, distanceInKm } from "@/lib/map";

export interface EventMapLinks {
  naver: string;
  hasCoordinates: boolean;
}

export function createEventMapLinks(
  name: string,
  address: string | null,
  latitude: number | null,
  longitude: number | null,
): EventMapLinks | null {
  const hasCoordinates = latitude != null && longitude != null;
  if (!address && !hasCoordinates) return null;

  const searchName = createMapSearchName(name);
  // 행사 세부 공간명은 네이버 지도에 별도 장소로 등록되지 않은 경우가 많다.
  // 도로명주소가 있으면 이를 우선 검색해 실제 방문 위치를 안정적으로 연다.
  const searchQuery = address?.trim() || searchName;
  const query = encodeURIComponent(searchQuery);
  if (!hasCoordinates) {
    return {
      naver: `https://map.naver.com/p/search/${query}`,
      hasCoordinates: false,
    };
  }

  return {
    naver: createNaverMapUrl(searchQuery, latitude, longitude),
    hasCoordinates: true,
  };
}

/** 장소 상세의 "근처에서 열리는 행사"로 볼 거리. 한 시설의 여러 건물과 바로 옆 광장까지 걸어서 닿는 범위다. */
const NEAR_PLACE_RADIUS_KM = 0.3;

/**
 * 장소에서 가까운 행사: 지금 신청·참여할 수 있는 행사 가운데 NEAR_PLACE_RADIUS_KM 안의 것을 가까운 순으로 고른다.
 * 행사에 좌표가 없으면 지도 탭처럼 장소 사전의 시설 좌표를 쓴다. 좌표를 알 수 없는 행사는 고르지 않는다.
 */
export function selectEventsNearPlace(
  place: Pick<Place, "latitude" | "longitude">,
  events: readonly Event[],
  limit = 4,
  now = new Date(),
): Event[] {
  return events
    .filter((event) => !isEventClosedForDiscovery(event, now))
    .flatMap((event) => {
      const coordinates = resolveEventCoordinates(event);
      if (coordinates === null) return [];
      const distanceKm = distanceInKm(place.latitude, place.longitude, coordinates.latitude, coordinates.longitude);
      return distanceKm <= NEAR_PLACE_RADIUS_KM ? [{ event, distanceKm }] : [];
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit)
    .map(({ event }) => event);
}

const NEARBY_PLACE_LIMIT = 4;
const SAME_FACILITY_DISTANCE_KM = 0.03;
const NEARBY_RADIUS_KM = 1;
const EXPANDED_NEARBY_RADIUS_KM = 2;

export interface NearbyPlace {
  place: ActivityPlace;
  distanceKm: number;
}

export function selectNearbyPlacesForEvent(coordinates: Coordinates | null, places: readonly Place[]): NearbyPlace[] {
  if (coordinates === null) return [];

  // 거리가 같은 곳은 가볼만한 곳 목록의 기본 순서를 따른다(2027-01-01).
  const nearby = selectActivityPlaces(places)
    .filter(({ isPublished, latitude, longitude }) => isPublished && Number.isFinite(latitude) && Number.isFinite(longitude))
    .map((place) => ({
      place,
      distanceKm: distanceInKm(coordinates.latitude, coordinates.longitude, place.latitude, place.longitude),
    }))
    .filter(({ distanceKm }) => distanceKm > SAME_FACILITY_DISTANCE_KM && distanceKm <= EXPANDED_NEARBY_RADIUS_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const withinInitialRadius = nearby.filter(({ distanceKm }) => distanceKm <= NEARBY_RADIUS_KM);
  return (withinInitialRadius.length >= NEARBY_PLACE_LIMIT ? withinInitialRadius : nearby).slice(0, NEARBY_PLACE_LIMIT);
}
