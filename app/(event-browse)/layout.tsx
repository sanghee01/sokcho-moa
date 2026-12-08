import type { ReactNode } from "react";
import { BannerVisibility } from "@/features/events/components/browse/banner-visibility";
import { CategoryNavigation } from "@/features/events/components/browse/category-navigation";
import { PopularBanner } from "@/features/events/components/browse/popular-banner";
import { toEventListItem } from "@/features/events/model/event-list";
import { isEventClosedForDiscovery } from "@/features/events/model/event-state";
import { getAllPublicEvents } from "@/features/events/queries";

/**
 * 홈과 분야(주제) 목록이 함께 쓰는 틀. 분야 탭을 여기에 두어 탭을 바꿀 때 아래 목록만 다시 불러온다.
 * "지금 많이 보는 행사" 배너는 홈(/)에서만 보여 주고 토픽 페이지(/topics/*)에서는 숨긴다(2026-12-08).
 * 이 묶음에는 loading.tsx를 두지 않는다. 있으면 제목(h1)과 행사 목록이 HTML의 푸터 뒤 숨김 영역으로 가서
 * JS를 실행하지 않는 크롤러가 못 읽을 수 있다. 탭을 바꾸는 동안에는 이전 목록이 남고, 누른 분야 탭이 먼저 선택된다(2026-11-15).
 * 정적 생성(SSG) + 관리자 온디맨드 갱신으로 서빙하고, 배너의 종료 여부는 브라우저 현재 시각으로 다시 고른다(2026-12-08).
 */
export default async function EventBrowseLayout({ children }: { children: ReactNode }) {
  const now = new Date();
  const renderedAt = now.toISOString();
  // 정적 생성 시점에 이미 끝난 행사는 빼고 후보만 넘겨 HTML payload를 줄인다.
  const popularCandidates = (await getAllPublicEvents())
    .filter((event) => event.viewCount > 0 && !isEventClosedForDiscovery(event, now))
    .map(toEventListItem);
  const banner = <PopularBanner events={popularCandidates} renderedAt={renderedAt} />;

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-2 sm:px-6 lg:pt-3">
        <CategoryNavigation />
      </div>
      <BannerVisibility>{banner}</BannerVisibility>
      {children}
    </>
  );
}
