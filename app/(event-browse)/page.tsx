import type { Metadata } from "next";
import { EventBrowsePage } from "@/features/events/components/browse/event-browse-page";
import { EVENT_RSS_PATH } from "@/features/events/rss";
import {
  HOME_TITLE,
  INDEXABLE_ROBOTS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OPEN_GRAPH_IMAGE_PATH,
  SITE_OPEN_GRAPH_IMAGES,
} from "@/lib/seo/site-identity";

// 정적 생성(SSG) + 관리자 온디맨드 갱신. 예전 /?category= 주소는 proxy.ts가 대표 주제 경로(/topics/*)로 308 이동한다(2026-12-08).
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

export default function HomePage() {
  return <EventBrowsePage />;
}
