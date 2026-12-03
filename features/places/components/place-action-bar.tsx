import type { ReactNode } from "react";
import { ExternalLink, MapPin, Ticket } from "lucide-react";
import { BottomActionBar } from "@/components/ui/bottom-action-bar";
import { iconProps } from "@/components/ui/icon";
import { activityPlacePath, getPlaceMapUrl } from "@/features/places/model/activity";
import type { ActivityPlace } from "@/features/places/model/place";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 가볼만한 곳 상세의 하단 행동 바. 행사 상세와 같은 공통 부품(components/ui/bottom-action-bar.tsx)이다(2026-11-29 사용자 결정: 배치 통일).
 * 여기서 사지 않고 밖으로 보낸다: 예매하기(accent, 예매처가 있을 때만) → 공식 홈페이지(primary) → 공유하기.
 * 공식 홈페이지는 시설 누리집이나 지자체 관광 안내 페이지(official_url)다. 버튼 이름은 "장소 안내"로 했다가 길 안내로 읽혀 되돌렸고, 아이콘도 예전처럼 둔다(2026-11-29 사용자 결정). 길찾기는 행사처럼 핵심 정보의 주소 아래 "네이버 지도" 링크로 둔다.
 * official_url이 없는 곳(2026-11-29 seed 기준 129곳 중 2곳)은 바에 primary가 비지 않게 길찾기가 공식 홈페이지 자리를 잇는다(2026-11-29 사용자 결정).
 */
export function PlaceActionBar({ place, leadingAction }: { place: ActivityPlace; /** 바 맨 왼쪽에 둘 저장 버튼. 다른 feature의 부품이라 app이 넘겨준다. */ leadingAction?: ReactNode }) {
  // 빈 문자열도 주소가 없는 것으로 본다.
  const officialUrl = place.officialUrl || null;
  const bookingUrl = place.bookingUrl || null;
  const base = { place_slug: place.slug, place_category: place.activityCategory };

  return (
    <BottomActionBar
      leadingAction={leadingAction}
      accentLink={bookingUrl === null ? null : {
        href: bookingUrl,
        label: "예매하기",
        icon: <Ticket {...iconProps} size={16} />,
        analytics: analyticsData("place_link_clicked", { ...base, link_type: "booking" }),
      }}
      primaryLink={officialUrl === null ? {
        href: getPlaceMapUrl(place),
        label: "길찾기",
        icon: <MapPin {...iconProps} size={16} />,
        analytics: analyticsData("place_link_clicked", { ...base, link_type: "map" }),
      } : {
        href: officialUrl,
        label: "공식 홈페이지",
        icon: <ExternalLink {...iconProps} size={16} />,
        analytics: analyticsData("place_link_clicked", { ...base, link_type: "official" }),
      }}
      // 버튼이 3개면 360px에서 자리가 모자라 공유하기는 아이콘만 둔다. 아이콘+"공식 홈페이지"가 132px를 써서 예매하기가 74px로 눌렸다.
      // 행사 상세는 글자가 짧아 3개가 다 들어가므로 글자를 유지한다(2026-11-29 사용자 결정).
      share={{ path: activityPlacePath(place.slug), contentType: "place", itemId: place.slug, isCompactOnMobile: bookingUrl !== null }}
    />
  );
}
