import type { Metadata } from "next";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/seo/json-ld";
import { getButtonClassName } from "@/components/ui/button-styles";
import { TransitionLink } from "@/components/ui/transition-link";
import { HomeBannerCarousel } from "@/features/banners/components/home-banner-carousel";
import { getPublicHomeBanners } from "@/features/banners/queries";
import { HomeWeeklyEvents } from "@/features/events/components/home/home-weekly-events";
import { EVENT_LIST_PATH } from "@/features/events/model/browse-url";
import { toEventListItem } from "@/features/events/model/event-list";
import { HOME_EVENT_CANDIDATE_LIMIT, selectHomeEvents } from "@/features/events/model/home-events";
import { getAllPublicEvents } from "@/features/events/queries";
import { EVENT_RSS_PATH } from "@/features/events/rss";
import { HomeFeaturedPlaces } from "@/features/places/components/home-featured-places";
import { ACTIVITY_LIST_PATH } from "@/features/places/model/activity";
import { selectHomeFeaturedPlaces } from "@/features/places/model/home-featured-places";
import { getPublicPlaces } from "@/features/places/queries";
import { analyticsData, type AnalyticsEventParams } from "@/lib/analytics/events";
import { getPublicEnv } from "@/lib/env";
import {
  HOME_TITLE,
  INDEXABLE_ROBOTS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OPEN_GRAPH_IMAGE_PATH,
  SITE_OPEN_GRAPH_IMAGES,
} from "@/lib/seo/site-identity";
import { buildSiteStructuredData } from "@/lib/seo/site-structured-data";

// 홈은 사이트 요약 화면이다: 배너 → 이번 주 속초 행사 → 요즘 많이 찾는 가볼만한 곳(2026-12-09 홈 개편).
// 행사 목록은 /events로 옮겼고, 지도는 홈에 두지 않고 주요 메뉴에만 둔다. 블로그 구역은 블로그 기능이 합쳐진 뒤 같은 방식으로 더한다.
// 정적 생성(SSG) + 관리자 저장 시 갱신(features/events/cache.ts·features/places/cache.ts의 revalidatePath("/"))으로 서빙하고,
// 시간 기반 ISR은 켜지 않는다(2026-12-08 PR #8). 시각에 따라 바뀌는 고르기는 브라우저가 한다.
export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: SITE_DESCRIPTION,
  // 새 행사 RSS 주소를 홈에서 알린다. 페이지마다 alternates를 새로 정하므로 루트 layout에 두면 사라진다(2026-11-15).
  alternates: { canonical: "/", types: { "application/rss+xml": EVENT_RSS_PATH } },
  robots: INDEXABLE_ROBOTS,
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "/",
    siteName: SITE_NAME,
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    images: SITE_OPEN_GRAPH_IMAGES,
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    images: [SITE_OPEN_GRAPH_IMAGE_PATH],
  },
};

type HomeSectionName = AnalyticsEventParams["home_view_all_clicked"]["home_section"];

/**
 * 홈의 한 구역: 제목(h2) → 내용 → "전체 보기" 버튼. 제목 모양은 상세 아래 구역과 같은 title-2이고, 버튼은 보조 행동인 tonal이다.
 * 버튼 문구에 검색어("속초 행사", "속초 가볼만한 곳")를 일부러 넣는다. "더보기"로 줄이지 않는다(2026-12-09 사용자 결정).
 */
function HomeSection({
  id,
  title,
  section,
  linkHref,
  linkLabel,
  children,
}: {
  id: string;
  title: string;
  section: HomeSectionName;
  linkHref: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-10 lg:mt-14">
      <h2 id={id} className="text-title-2 text-content-strong">{title}</h2>
      <div className="mt-4">{children}</div>
      <TransitionLink
        href={linkHref}
        pendingLabel={`${linkLabel} 불러오는 중`}
        showPendingIndicator={false}
        {...analyticsData("home_view_all_clicked", { home_section: section })}
        className={`${getButtonClassName({ variant: "tonal", width: "fullOnMobile" })} mt-6`}
      >
        {linkLabel}
      </TransitionLink>
    </section>
  );
}

export default async function HomePage() {
  const [events, places, banners] = await Promise.all([getAllPublicEvents(), getPublicPlaces(), getPublicHomeBanners()]);
  const now = new Date();
  const renderedAt = now.toISOString();
  // 브라우저가 지금 시각 기준으로 다시 고를 후보. 카드에 쓰는 필드만 넘긴다.
  const weeklyCandidates = selectHomeEvents(events, now, HOME_EVENT_CANDIDATE_LIMIT).map(toEventListItem);
  const featuredPlaces = selectHomeFeaturedPlaces(places);

  return (
    <main id="main-content">
      <JsonLd data={buildSiteStructuredData(getPublicEnv().NEXT_PUBLIC_SITE_URL)} />
      <h1 className="sr-only">속초모아 · 속초 행사와 가볼만한 곳을 한곳에</h1>
      {/* 관리자가 올린 홈 배너(2026-12-09 #10)를 모양·동작 그대로 맨 위에 둔다. */}
      <HomeBannerCarousel banners={banners} />
      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <HomeSection
          id="home-weekly-events-title"
          title="이번 주 속초 행사"
          section="weekly_events"
          linkHref={EVENT_LIST_PATH}
          linkLabel="속초 행사 일정 전체 보기"
        >
          <HomeWeeklyEvents events={weeklyCandidates} renderedAt={renderedAt} />
        </HomeSection>
        {featuredPlaces.length > 0 && (
          <HomeSection
            id="home-featured-places-title"
            title="요즘 많이 찾는 가볼만한 곳"
            section="featured_places"
            linkHref={ACTIVITY_LIST_PATH}
            linkLabel="속초 가볼만한 곳 전체 보기"
          >
            <HomeFeaturedPlaces places={featuredPlaces} />
          </HomeSection>
        )}
      </div>
    </main>
  );
}
