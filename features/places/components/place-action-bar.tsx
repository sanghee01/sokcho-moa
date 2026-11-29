import { BottomActionBar } from "@/components/ui/bottom-action-bar";
import { activityPlacePath, getPlaceMapUrl } from "@/features/places/model/activity";
import type { ActivityPlace } from "@/features/places/model/place";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 가볼만한 곳 상세의 하단 행동 바. 행사 상세와 같은 공통 부품(components/ui/bottom-action-bar.tsx)이다(2026-11-29 사용자 결정: 배치 통일).
 * 여기서 사지 않고 밖으로 보낸다: 예매하기(accent, 예매처가 있을 때만) → 장소 안내(primary, 공식 홈페이지) → 공유하기.
 * 장소 안내는 공식 홈페이지나 지자체 관광 안내 페이지(official_url)다. 길찾기는 행사처럼 핵심 정보의 주소 아래 "네이버 지도" 링크로 둔다.
 * official_url이 없는 곳(2026-11-29 seed 기준 129곳 중 2곳)은 바에 primary가 비지 않게 길찾기가 장소 안내 자리를 잇는다(2026-11-29 사용자 결정).
 */
export function PlaceActionBar({ place }: { place: ActivityPlace }) {
  // 빈 문자열도 주소가 없는 것으로 본다.
  const officialUrl = place.officialUrl || null;
  const bookingUrl = place.bookingUrl || null;
  const base = { place_slug: place.slug, place_category: place.activityCategory };

  return (
    <BottomActionBar
      accentLink={bookingUrl === null ? null : {
        href: bookingUrl,
        label: "예매하기",
        analytics: analyticsData("place_link_clicked", { ...base, link_type: "booking" }),
      }}
      primaryLink={officialUrl === null ? {
        href: getPlaceMapUrl(place),
        label: "길찾기",
        analytics: analyticsData("place_link_clicked", { ...base, link_type: "map" }),
      } : {
        href: officialUrl,
        label: "장소 안내",
        analytics: analyticsData("place_link_clicked", { ...base, link_type: "official" }),
      }}
      share={{ path: activityPlacePath(place.slug), contentType: "place", itemId: place.slug }}
    />
  );
}
