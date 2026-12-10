import type { ReactNode } from "react";
import { HomeBannerCarousel } from "@/features/banners/components/home-banner-carousel";
import { getPublicHomeBanners } from "@/features/banners/queries";
import { BannerVisibility } from "@/features/events/components/browse/banner-visibility";
import { CategoryNavigation } from "@/features/events/components/browse/category-navigation";

/**
 * 행사 목록(/events)과 분야(주제) 목록이 함께 쓰는 틀. 분야 탭을 여기에 두어 탭을 바꿀 때 아래 목록만 다시 불러온다.
 * 위쪽 배너는 관리자가 올린 이미지 + 링크이고(2026-12-09, 예전 "지금 많이 보는 행사"를 바꿈), 전체 목록(/events)에서만 보여 준다(2026-12-08).
 * 목록은 2026-12-09 홈 개편 때 홈(/)에서 /events로 옮겼고, 홈은 같은 배너를 맨 위에 따로 둔다(app/page.tsx). /events에 둘지는 오너 결정 전이다.
 * 이 묶음에는 loading.tsx를 두지 않는다. 있으면 제목(h1)과 행사 목록이 HTML의 푸터 뒤 숨김 영역으로 가서
 * JS를 실행하지 않는 크롤러가 못 읽을 수 있다. 탭을 바꾸는 동안에는 이전 목록이 남고, 누른 분야 탭이 먼저 선택된다(2026-11-15).
 * 정적 생성(SSG) + 관리자 온디맨드 갱신으로 서빙한다. 배너는 시각에 따라 바뀌지 않아 브라우저에서 다시 고르지 않는다.
 */
export default async function EventBrowseLayout({ children }: { children: ReactNode }) {
  const banners = await getPublicHomeBanners();

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-2 sm:px-6 lg:pt-3">
        <CategoryNavigation />
      </div>
      <BannerVisibility><HomeBannerCarousel banners={banners} /></BannerVisibility>
      {children}
    </>
  );
}
