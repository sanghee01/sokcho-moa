import type { Metadata } from "next";
import { NoticeList } from "@/features/notices/components/notice-list";
import { getPublicNotices } from "@/features/notices/queries";
import {
  NOINDEX_FOLLOW_ROBOTS,
  SITE_NAME,
  SITE_OPEN_GRAPH_IMAGE_PATH,
  SITE_OPEN_GRAPH_IMAGES,
} from "@/lib/seo/site-identity";

const NOTICES_DESCRIPTION = `${SITE_NAME}의 공지와 새로 바뀐 점을 알려 드립니다.`;

export const metadata: Metadata = {
  title: "공지사항",
  description: NOTICES_DESCRIPTION,
  alternates: { canonical: "/notices" },
  // 공지는 검색으로 찾을 글이 아니고, 목록 본문이 짧아 구글이 푸터 문구를 스니펫으로 보였다. 링크는 따라가게 둔다(2026-11-30 사용자 결정).
  robots: NOINDEX_FOLLOW_ROBOTS,
  // 루트 layout의 홈 공유 정보를 물려받지 않게 자기 주소·제목·설명으로 덮는다(2026-12-11 PR #15 리뷰).
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "/notices",
    siteName: SITE_NAME,
    title: `공지사항 | ${SITE_NAME}`,
    description: NOTICES_DESCRIPTION,
    images: SITE_OPEN_GRAPH_IMAGES,
  },
  twitter: {
    card: "summary_large_image",
    title: `공지사항 | ${SITE_NAME}`,
    description: NOTICES_DESCRIPTION,
    images: [SITE_OPEN_GRAPH_IMAGE_PATH],
  },
};

export default async function NoticesPage() {
  const notices = await getPublicNotices();
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 lg:pt-12">
      <h1 className="text-title-1 text-content-strong lg:text-title-1-lg">공지사항</h1>
      <NoticeList notices={notices} />
    </main>
  );
}
