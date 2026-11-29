import { CarFront, CircleOff, Clock, MapPin, Phone, Ticket } from "lucide-react";
import { FactMapLink, FactRow } from "@/components/ui/fact-list";
import { iconProps } from "@/components/ui/icon";
import { getPlaceMapUrl } from "@/features/places/model/activity";
import type { ActivityPlace } from "@/features/places/model/place";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 즐길거리 상세의 핵심 정보: 운영시간, 휴무, 요금, 주소(+ 네이버 지도 링크), 전화, 주차. 값이 없는 행은 뺀다.
 * 행 모양은 행사 상세와 같은 components/ui/fact-list.tsx를 쓴다(.ai/DESIGN.md Components > FactList).
 * 요금은 대표값 한 줄만 둔다. 시즌별·권종별 요금표는 옮기지 않고 공식 홈페이지로 보낸다(2026-11-21).
 */
export function PlaceFactList({ place }: { place: ActivityPlace }) {
  return (
    <section aria-labelledby="facts-title" className="mt-6">
      <h2 id="facts-title" className="sr-only">핵심 정보</h2>
      <dl>
        {place.hoursSummary !== null && (
          <FactRow icon={<Clock {...iconProps} />} label="운영시간"><span className="whitespace-pre-line">{place.hoursSummary}</span></FactRow>
        )}
        {place.closedSummary !== null && (
          <FactRow icon={<CircleOff {...iconProps} />} label="휴무">{place.closedSummary}</FactRow>
        )}
        {place.priceSummary !== null && (
          <FactRow icon={<Ticket {...iconProps} />} label="요금"><span className="whitespace-pre-line">{place.priceSummary}</span></FactRow>
        )}
        {/* 주소 행은 항상 둔다. 좌표는 모든 장소에 있어 주소가 없는 곳도 지도 링크로 길을 찾을 수 있다(행사 장소 행과 같음, 2026-11-29). */}
        <FactRow icon={<MapPin {...iconProps} />} label="주소">
          {place.address !== null && <span className="block">{place.address}</span>}
          <FactMapLink
            href={getPlaceMapUrl(place)}
            analytics={analyticsData("place_link_clicked", { place_slug: place.slug, place_category: place.activityCategory, link_type: "map" })}
          />
        </FactRow>
        {place.phone !== null && (
          <FactRow icon={<Phone {...iconProps} />} label="전화">
            <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className="tabular-nums text-primary-text underline decoration-line-strong underline-offset-4">{place.phone}</a>
          </FactRow>
        )}
        {place.parkingSummary !== null && (
          // 주차는 값이 "무료"·"가능"처럼 짧아 아이콘만으로는 요금과 헷갈린다. 이 행만 라벨을 화면에도 적는다.
          <FactRow icon={<CarFront {...iconProps} />} label="주차"><span className="whitespace-pre-line"><span aria-hidden="true" className="text-content-muted">주차 </span>{place.parkingSummary}</span></FactRow>
        )}
      </dl>
    </section>
  );
}
