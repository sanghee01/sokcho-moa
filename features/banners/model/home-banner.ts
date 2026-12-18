// 홈 위쪽 배너의 화면 규칙(2026-12-09 사용자 결정, .ai/DESIGN.md 홈·주제 목록 > 배너).
// 배너 한 장은 모바일 이미지(필수)와 PC 이미지(선택)를 가진다. 글자가 이미지 안에 있어 어떤 이미지도 자르지 않는다.
// 자리 비율에 맞으면 꽉 채우고, 맞지 않으면 가운데에 두고 남는 곳은 같은 이미지를 흐려 채운다(2026-12-09 사용자 결정).

/** 방문자에게 보이는 배너. 공개한 배너만 이 타입으로 만든다. */
export interface HomeBanner {
  id: string;
  /** 이미지 대체 텍스트. 이미지 안의 문구를 그대로 적는다. */
  title: string;
  linkUrl: string;
  mobileImageUrl: string;
  /** 없으면 PC에서도 모바일 이미지를 가운데 두고 같은 이미지를 흐려 배경으로 깐다. */
  desktopImageUrl: string | null;
}

export const homeBannerImageSlots = ["mobile", "desktop"] as const;

export type HomeBannerImageSlot = (typeof homeBannerImageSlots)[number];

interface HomeBannerImageSpec {
  label: string;
  /** 가로 ÷ 세로 */
  aspectRatio: number;
  aspectLabel: string;
  /** 관리자에게 권하는 원본 크기 */
  recommendedWidthPx: number;
  recommendedHeightPx: number;
  /** 최적화 뒤 저장하는 최대 가로(비율이 다른 이미지는 이 가로 × 자리 비율의 상자 안). 모바일 이미지는 1023px 태블릿까지 쓰고, PC 이미지는 콘텐츠 폭 1104px의 2배 화면을 본다. */
  maxWidthPx: number;
}

/**
 * 1024px(lg) 미만은 모바일 이미지, 이상은 PC 이미지. GA 2026-11 기준 태블릿 사용자가 1%라 경계를 하나만 둔다(2026-12-09 사용자 결정).
 * 비율은 이전 "많이 보는 행사" 배너 높이(모바일 192px, lg 304px)와 비슷하게 맞췄다.
 */
export const homeBannerImageSpecs: Record<HomeBannerImageSlot, HomeBannerImageSpec> = {
  mobile: { label: "모바일 이미지", aspectRatio: 2, aspectLabel: "2:1", recommendedWidthPx: 1080, recommendedHeightPx: 540, maxWidthPx: 1600 },
  desktop: { label: "PC 이미지", aspectRatio: 4, aspectLabel: "4:1", recommendedWidthPx: 2400, recommendedHeightPx: 600, maxWidthPx: 2400 },
};

/** PC 이미지로 바꾸는 화면 폭. Tailwind lg와 같다. */
export const HOME_BANNER_DESKTOP_MEDIA = "(min-width: 1024px)";

/** 올린 이미지 비율이 이만큼 어긋나도 자리 비율에 맞는 것으로 보고 가장자리 몇 px를 잘라 꽉 채운다(만들 때 생기는 차이). */
export const HOME_BANNER_ASPECT_TOLERANCE = 0.03;

export function isHomeBannerImageSlot(value: string | undefined): value is HomeBannerImageSlot {
  return homeBannerImageSlots.some((slot) => slot === value);
}

/** 올린 이미지가 그 자리 비율에 맞는지. 맞지 않아도 받고, 가운데에 두고 남는 곳을 흐린 배경으로 채운다. */
export function isHomeBannerAspectMatch(slot: HomeBannerImageSlot, widthPx: number, heightPx: number) {
  if (widthPx <= 0 || heightPx <= 0) return false;
  const { aspectRatio } = homeBannerImageSpecs[slot];
  return Math.abs(widthPx / heightPx - aspectRatio) / aspectRatio <= HOME_BANNER_ASPECT_TOLERANCE;
}

/** 비율이 맞지 않는 이미지를 올렸을 때 관리자에게 보이는 안내. 오류가 아니라 어떻게 보일지와 꽉 채우는 방법을 알린다. */
export function getHomeBannerAspectNotice(slot: HomeBannerImageSlot) {
  const spec = homeBannerImageSpecs[slot];
  return `${spec.aspectLabel} 비율이 아니라 가운데에 두고 남는 곳은 흐린 배경으로 채웁니다. 꽉 채우려면 ${spec.recommendedWidthPx}×${spec.recommendedHeightPx}로 만들어 주세요.`;
}

/** 다른 사이트로 가는 http(s) 주소인지. 바깥 주소와 사이트 안 경로 모두 같은 탭으로 열되, 바깥 주소는 일반 <a>로 이동한다(2026-12-16 사용자 결정). */
export function isExternalHomeBannerLink(linkUrl: string) {
  return /^https?:\/\//i.test(linkUrl);
}
