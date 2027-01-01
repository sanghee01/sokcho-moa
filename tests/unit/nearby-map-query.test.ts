import { describe, expect, it } from "vitest";
import { nearbyPlacesMapHref, readNearbyMapCenter } from "@/features/map/model/nearby-map-query";

describe("주변 명소 지도 딥링크", () => {
  it("장소 레이어 주소에서 소수점 다섯 자리 좌표를 읽는다", () => {
    const href = nearbyPlacesMapHref({ latitude: 38.1907984, longitude: 128.603467 });
    expect(href).toBe("/map?layer=places&center=38.19080,128.60347");
    expect(readNearbyMapCenter(new URL(href, "https://example.com").searchParams))
      .toEqual({ latitude: 38.1908, longitude: 128.60347 });
  });

  it.each([
    "layer=places",
    "layer=places&center=38.19,",
    "layer=places&center=38.19,128.6,1",
    "layer=places&center=38.19,1e2",
    "layer=places&center=39,128.6",
    "layer=events&center=38.19,128.6",
    "layer=places&center=38.19,128.6&place=place:sokcho-beach",
  ])("유효한 장소 레이어의 시작 좌표만 허용한다 (%s)", (query) => {
    expect(readNearbyMapCenter(new URLSearchParams(query))).toBeNull();
  });
});
