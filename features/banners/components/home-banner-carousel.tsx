import Link from "next/link";
import { BannerCarousel } from "@/components/ui/banner-carousel";
import { HomeBannerBackdrop } from "@/features/banners/components/home-banner-backdrop";
import {
  HOME_BANNER_DESKTOP_MEDIA,
  isExternalHomeBannerLink,
  type HomeBanner,
} from "@/features/banners/model/home-banner";
import { analyticsData } from "@/lib/analytics/events";

// 한 장의 상자. 비율을 고정해 이미지가 뜨기 전에도 자리를 잡는다(화면 밀림 없음).
// 1024px(lg) 미만 2:1 모바일 이미지, 이상 4:1 PC 이미지(2026-12-09 사용자 결정, .ai/DESIGN.md 홈 > 배너).
const slideClassName = "relative block aspect-2/1 overflow-hidden bg-surface-muted lg:aspect-4/1";

/**
 * 모바일·PC 이미지를 화면 폭에 따라 바꾸는 그림(art direction). next/image는 한 장만 다루므로 <picture>로 쓴다.
 * 이미지는 올릴 때 이미 WebP로 최적화했다(features/banners/admin/image/optimize.ts).
 * 이미지 안의 글자가 잘리지 않게 늘 자르지 않고(object-contain) 가운데에 두고, 자리 비율과 달라 남는 곳은 지금 보이는 이미지를 흐려 채운다
 * (2026-12-09 사용자 결정). 비율이 맞는 이미지는 꽉 차서 배경이 보이지 않는다. PC 이미지가 없으면 PC에서도 모바일 이미지를 이렇게 보인다.
 */
function HomeBannerPicture({ banner, isFirst }: { banner: HomeBanner; isFirst: boolean }) {
  const hasDesktopImage = banner.desktopImageUrl !== null;
  return (
    <>
      <HomeBannerBackdrop src={banner.mobileImageUrl} title={banner.title} className={hasDesktopImage ? "lg:hidden" : ""} />
      {banner.desktopImageUrl !== null && <HomeBannerBackdrop src={banner.desktopImageUrl} title={banner.title} className="hidden lg:block" />}
      <picture>
        {Boolean(hasDesktopImage) && <source media={HOME_BANNER_DESKTOP_MEDIA} srcSet={banner.desktopImageUrl ?? undefined} />}
        <img
          src={banner.mobileImageUrl}
          alt={banner.title}
          // 첫 장은 홈 첫 화면의 가장 큰 그림이라 바로 받고, 나머지는 넘길 때 받는다.
          loading={isFirst ? "eager" : "lazy"}
          fetchPriority={isFirst ? "high" : "auto"}
          decoding="async"
          className="absolute inset-0 size-full object-contain"
        />
      </picture>
    </>
  );
}

function HomeBannerSlide({ banner, position }: { banner: HomeBanner; position: number }) {
  const tracking = analyticsData("select_promotion", {
    promotion_id: banner.id,
    promotion_name: banner.title,
    creative_slot: `home_top_${position}`,
  });
  const picture = <HomeBannerPicture banner={banner} isFirst={position === 1} />;

  // 다른 사이트는 새 탭으로, 속초모아 안의 경로는 같은 탭으로 연다(2026-12-09 사용자 결정).
  if (isExternalHomeBannerLink(banner.linkUrl)) {
    return (
      <a href={banner.linkUrl} target="_blank" rel="noopener noreferrer" {...tracking} className={slideClassName}>
        {picture}
        <span className="sr-only">(새 탭에서 열림)</span>
      </a>
    );
  }
  return (
    <Link href={banner.linkUrl} {...tracking} className={slideClassName}>
      {picture}
    </Link>
  );
}

/**
 * 홈 위쪽 배너. 관리자가 올린 이미지 + 링크를 최근에 공개한 것부터 넘겨 보여 준다(2026-12-09, "지금 많이 보는 행사"를 바꿈).
 * 배너 목록은 정적 HTML에 들어 있고, 관리자가 저장할 때만 홈을 다시 만든다(features/banners/cache.ts).
 */
export function HomeBannerCarousel({ banners }: { banners: HomeBanner[] }) {
  if (banners.length === 0) return null;
  // 위 여백은 배너가 가져, 배너가 없을 때 빈 여백이 남지 않게 한다(2026-11-22).
  // PC(lg)는 헤더와 배너가 붙어 보여 32px로 넓혔다. 모바일 16px은 그대로 둔다(2026-12-11 오너 요청).
  // 아래 여백은 두지 않는다. 배너 → 첫 구역 간격은 HomeSection의 mt(32px, lg 48px)가 맡아 구역 사이 간격과 같다.
  // 예전 아래 여백(8px, lg 32px)은 배너가 목록 위에 있을 때 상태 탭과의 간격이었고, 홈에 더해져 lg에서 80px로 벌어졌다(2026-12-11 오너 요청).
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:pt-8">
      <div className="overflow-hidden rounded-card">
        <BannerCarousel
          label="홈 배너"
          slides={banners.map((banner, index) => <HomeBannerSlide key={banner.id} banner={banner} position={index + 1} />)}
        />
      </div>
    </div>
  );
}
