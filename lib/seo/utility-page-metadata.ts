import type { Metadata } from "next";
import { SITE_NAME, SITE_OPEN_GRAPH_IMAGE_PATH, SITE_OPEN_GRAPH_IMAGES } from "@/lib/seo/site-identity";

/**
 * 검색에 올리지 않는 보조 페이지의 metadata. 공유 정보(og·twitter)를 페이지마다 정하지 않으면 루트 layout의 홈 주소·제목을
 * 물려받아 미리보기가 홈으로 보였다. 주소는 canonical, 제목은 문서 제목과 같게 둔다(2026-12-11 PR #15 리뷰).
 */
function buildUtilityPageMetadata({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  const shareTitle = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: { index: false, follow: true },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: path,
      siteName: SITE_NAME,
      title: shareTitle,
      description,
      images: SITE_OPEN_GRAPH_IMAGES,
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
      images: [SITE_OPEN_GRAPH_IMAGE_PATH],
    },
  };
}

export const reportPageMetadata = buildUtilityPageMetadata({
  path: "/report",
  title: "제보하기",
  description: "속초모아에 아직 없는 행사·축제나 가볼만한 곳을 제보해 주세요.",
});

export const contactPageMetadata = buildUtilityPageMetadata({
  path: "/contact",
  title: "문의",
  description: "속초모아에 행사를 제보하거나, 의견을 보내거나, 카카오톡으로 물어보세요.",
});

export const privacyPageMetadata = buildUtilityPageMetadata({
  path: "/privacy",
  title: "개인정보 처리방침",
  description: "속초모아가 처리하는 정보, Google Analytics 사용과 쿠키 거부 방법, 문의처를 안내합니다.",
});

export const feedbackPageMetadata = buildUtilityPageMetadata({
  path: "/feedback",
  title: "의견 보내기",
  description: "속초모아를 사용하며 느낀 불편한 점, 개선 아이디어와 사용평을 보내 주세요.",
});
