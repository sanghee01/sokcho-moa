"use client";

import Link from "next/link";
import { BannerCarousel } from "@/components/ui/banner-carousel";
import { bannerSlideBottomSpaceClassName } from "@/components/ui/banner-styles";
import { EventImage } from "@/features/events/components/event-image";
import { EventImagePlaceholder } from "@/features/events/components/event-image-placeholder";
import { PosterBackdrop } from "@/features/events/components/poster-backdrop";
import { selectPopularEvents } from "@/features/events/model/event-list";
import { formatShortDateRange } from "@/features/events/model/format";
import type { EventListItem } from "@/features/events/model/event-list";
import { analyticsData } from "@/lib/analytics/events";
import { useCurrentTime } from "@/lib/use-current-time";

// 배너 높이. 모바일 192px, sm 240px, lg 304px. 모든 장이 같은 높이를 쓴다.
const bannerHeightClassName = "h-48 sm:h-60 lg:h-76";

/**
 * 많이 보는 행사 한 장(A안, 2026-11-06 결정). 같은 포스터를 크게 흐려 배경으로 깔고, 위에 포스터 전체를 잘리지 않게 둔다.
 * 포스터 비율이 제각각이어도 잘려 보이지 않는다. 공연 예매 앱 상단 배너와 같은 방식이다. 장 전체가 상세로 가는 링크다.
 */
function PopularSlide({ event }: { event: EventListItem }) {
  return (
    <Link
      href={`/events/${event.slug}`}
      {...analyticsData("select_content", {
        content_type: "event",
        content_id: event.slug,
        content_source: "popular_events",
        event_category: event.category,
      })}
      className={`relative block overflow-hidden bg-content-strong ${bannerHeightClassName}`}
    >
      <PosterBackdrop imageUrl={event.imageUrl} title={event.title} />
      {/* md 이상에서는 좌우 넘김 버튼(왼쪽·오른쪽 12px + 44px)이 내용을 가리지 않게 안쪽 여백을 64px로 둔다(2026-11-06).
          아래는 점·멈춤 버튼 줄 자리만큼 비운다(banner-styles.ts의 bannerSlideBottomSpaceClassName, 2026-11-07). */}
      <div className={`relative mx-auto flex h-full max-w-6xl items-center gap-4 px-4 pt-5 sm:px-6 md:px-16 lg:gap-10 ${bannerSlideBottomSpaceClassName}`}>
        <div className="min-w-0 flex-1 text-on-image">
          {/* 순위 숫자(1, 2, 3)는 붙이지 않는다(2026-11-06 사용자 결정). */}
          <p className="text-caption font-semibold opacity-90">지금 많이 보는 행사</p>
          <p className="mt-1 line-clamp-2 text-title-2 lg:text-title-1-lg">{event.title}</p>
          <p className="mt-1.5 truncate text-caption opacity-90 tabular-nums lg:text-body">
            {formatShortDateRange(event.eventStartAt, event.eventEndAt)} · {event.locationName ?? "장소 원문 확인"}
          </p>
        </div>
        <div className="relative aspect-3/4 h-full shrink-0 overflow-hidden rounded-control">
          <EventImage
            src={event.imageUrl}
            alt={event.title}
            fit="contain"
            sizes="(min-width: 1024px) 220px, 140px"
            fallback={<EventImagePlaceholder alt={`${event.title} 기본 포스터`} />}
          />
        </div>
      </div>
    </Link>
  );
}

/**
 * 목록 위쪽 배너(.ai/DESIGN.md 페이지 구조 > 홈·주제 목록). 모든 분야 탭에서 같은 "지금 많이 보는 행사"를 보여 준다.
 * 정적 생성(SSG) 뒤에도 종료·신청 마감된 행사가 배너에 남지 않게 브라우저 현재 시각으로 다시 고른다(2026-12-08).
 */
export function PopularBanner({ events, renderedAt }: { events: EventListItem[]; renderedAt: string }) {
  const now = useCurrentTime(renderedAt);
  const popularEvents = selectPopularEvents(events, now);
  if (popularEvents.length === 0) return null;
  // 배너 위아래 여백은 배너가 가진다. 배너가 없을 때 칩과 목록 사이에 빈 여백이 남지 않게 하려는 것이다(2026-11-22, layout.tsx).
  // 아래 여백은 예전 배너~상태 탭 간격(24px, lg 48px)을 지킨다: 여기 8px(lg 32px) + 목록의 위 여백 16px.
  return (
    <div className="pb-2 pt-4 lg:pb-8">
      <BannerCarousel
        label="지금 많이 보는 행사"
        slides={popularEvents.map((event) => <PopularSlide key={event.id} event={event} />)}
      />
    </div>
  );
}
