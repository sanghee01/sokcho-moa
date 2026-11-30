import type { Metadata } from "next";

export const SITE_NAME = "속초모아";
export const SITE_ALTERNATE_NAMES = ["속초 모아", "Sokcho Moa"] as const;
export const HOME_TITLE = "속초모아 | 속초 행사·축제 일정";
// 가볼만한 곳(속초·고성·양양)이 sitemap의 절반 가까이를 차지해 사이트 소개에 넣었다. 홈 제목은 "속초 축제 일정" 검색 순위를 받치고 있어 그대로 둔다(2026-11-30).
export const SITE_DESCRIPTION = "속초모아(속초 모아)는 속초의 행사, 축제, 공연, 체험, 교육, 전시 일정을 날짜·장소·신청 정보와 함께 알려 주고, 속초·고성·양양 가볼만한 곳의 운영시간·요금·위치를 모아 제공합니다.";
// 검색엔진 로고·사이트맵·manifest가 함께 쓰는 512px 로고(public/icon.jpeg). 탭 파비콘은 app/icon.png로 따로 둔다(2026-11-07).
// 이 URL은 구조화 데이터·사이트맵으로 검색엔진에 이미 알려져 있어, 다른 브랜드 이미지와 달리 public/brand/로 옮기지 않았다(2026-11-07).
export const SITE_LOGO_PATH = "/icon.jpeg";
export const SITE_OPEN_GRAPH_IMAGE_PATH = "/opengraph-image";
// 페이지가 openGraph를 새로 정하면 루트 layout의 공유 이미지를 물려받지 못한다. 그런 페이지가 기본 이미지를 넣을 때 쓴다(2026-11-21).
export const SITE_OPEN_GRAPH_IMAGES = [{ url: SITE_OPEN_GRAPH_IMAGE_PATH, width: 1200, height: 630, alt: `${SITE_NAME} 로고` }];
// 방문자 문의 창구. 푸터와 개인정보 처리방침의 연락처가 함께 쓴다(2026-11-07).
export const SITE_INQUIRY_URL = "https://open.kakao.com/o/s7kFbUEi";

// 화면은 열되 검색 결과에는 올리지 않는 페이지(예: 행사가 없는 달·분야 페이지). 안의 링크는 따라가게 둔다.
export const NOINDEX_FOLLOW_ROBOTS: Metadata["robots"] = { index: false, follow: true };

export const INDEXABLE_ROBOTS: Metadata["robots"] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};
