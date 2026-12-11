import type { Metadata } from "next";

export const SITE_NAME = "속초모아";
export const SITE_ALTERNATE_NAMES = ["속초 모아", "Sokcho Moa"] as const;
// 홈(/)은 사이트 요약 화면이라 브랜드 중심으로 둔다. "속초 행사·축제 일정" 검색어는 행사 목록(/events)이 받는다(2026-12-09 홈 개편).
export const HOME_TITLE = "속초모아 | 속초 행사·가볼만한 곳·지도를 한곳에";
export const SITE_DESCRIPTION = "속초모아(속초 모아)는 이번 주 속초 행사와 요즘 많이 찾는 속초·고성·양양 가볼만한 곳, 행사·장소 지도를 한곳에 모아 보여 주는 사이트입니다.";
// 행사 목록(/events). 예전 홈의 제목을 넘겨받았다. 이 제목이 "속초 축제 일정" 검색 순위를 받치고 있다(2026-11-30, 2026-12-09 /events로 옮김).
// 다른 페이지와 같은 "검색어 | 브랜드" 순서로 바꿨다(2026-12-11 오너 요청). 구조화 데이터의 경로 이름은 검색어 부분만 쓴다.
export const EVENT_LIST_HEADING = "속초 행사·축제 일정";
export const EVENT_LIST_TITLE = `${EVENT_LIST_HEADING} | ${SITE_NAME}`;
// 행사 목록(/events) 검색 설명·OG 설명·RSS 채널 설명. 사이트 소개(SITE_DESCRIPTION)는 홈에 두고, 목록은 행사 일정만 말한다(2026-12-11 SEO 점검).
// 목록에는 다음 달 이후 행사도 있고 "이번 주"는 홈 구역 이름과 겹쳐 끝 문장에서 뺐다(2026-12-11 PR #15 리뷰).
export const EVENT_LIST_DESCRIPTION = "속초 행사·축제·공연·체험·교육·전시 일정을 날짜·장소·신청 정보와 함께 모아 보여 줍니다. 진행 중이거나 곧 열리는 속초 행사를 확인하세요.";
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
