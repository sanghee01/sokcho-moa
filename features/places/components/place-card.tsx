import { MapPin } from "lucide-react";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import { activityCategoryLabels, activityPlacePath } from "@/features/places/model/activity";
import type { ActivityPlace } from "@/features/places/model/place";
import { selectPlacePhoto } from "@/features/places/model/place-photo";
import { analyticsData } from "@/lib/analytics/events";

/** 이 넓이부터 4:3 원본 사진을 쓴다. 그보다 좁으면 정사각 썸네일이다(명세 2-3, 2026-12-11부터 모바일 2열 격자). */
const PLACE_CARD_WIDE_MEDIA = "(min-width: 768px)";

/**
 * 장소 카드(.ai/DESIGN.md PlaceCard, 2026-12-10 홈 요약 명세 v1). 카드 전체가 상세로 가는 링크 하나다.
 * 사진 → 분류 → 이름 → 한 줄 소개. 사진 자리는 비율로 먼저 잡아 늦게 떠도 글이 밀리지 않는다.
 * 모바일은 정사각 썸네일(240px), md 이상은 4:3 원본을 <picture>로 바꿔 받는다. next/image는 한 장만 다뤄서 홈 배너와 같은 방식을 쓴다.
 * 대체 텍스트는 목록 줄(ActivityPlaceRow)과 같이 장면 설명(없으면 장소명)을 쓴다. 빈 alt가 네이버 서치어드바이저 SEO 경고로 잡혔다(2026-12-06).
 * 사진이 없으면 같은 비율의 중립 상자에 지도 핀만 둔다. 격자 카드는 사진 자리를 빼면 옆 카드와 줄이 어긋난다(2026-12-10).
 */
export function PlaceCard({ place, contentSource }: {
  place: ActivityPlace;
  /** GA select_content의 출처. 지금은 홈에서만 쓴다. */
  contentSource: "home_featured_places";
}) {
  const photo = selectPlacePhoto(place);
  return (
    <TransitionLink
      href={activityPlacePath(place.slug)}
      showPendingIndicator={false}
      {...analyticsData("select_content", { content_type: "place", content_id: place.slug, content_source: contentSource, place_category: place.activityCategory })}
      className="group block rounded-card"
    >
      <span className="relative block aspect-square overflow-hidden rounded-card bg-surface-muted md:aspect-4/3">
        {photo !== null
          ? (
            <picture>
              <source media={PLACE_CARD_WIDE_MEDIA} srcSet={photo.url} />
              <img src={photo.thumbnailUrl ?? photo.url} alt={photo.alt} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
            </picture>
          )
          : <span className="absolute inset-0 flex items-center justify-center text-content-subtle"><MapPin {...iconProps} size={28} /></span>}
      </span>
      <span className="mt-2 block text-caption text-content-subtle">{activityCategoryLabels[place.activityCategory]}</span>
      <span className="mt-0.5 block text-title-3 text-content-strong group-hover:text-primary-text">{place.name}</span>
      {Boolean(place.summary) && <span className="mt-1 line-clamp-2 text-caption text-content-muted lg:text-label">{place.summary}</span>}
    </TransitionLink>
  );
}
