import type { Metadata } from "next";
import { EventBrowsePage } from "@/features/events/components/browse/event-browse-page";
import { EVENT_LIST_PATH } from "@/features/events/model/browse-url";
import { EVENT_RSS_PATH } from "@/features/events/rss";
import {
  EVENT_LIST_DESCRIPTION,
  EVENT_LIST_TITLE,
  INDEXABLE_ROBOTS,
  SITE_NAME,
  SITE_OPEN_GRAPH_IMAGE_PATH,
  SITE_OPEN_GRAPH_IMAGES,
} from "@/lib/seo/site-identity";

// 행사 목록. 예전 홈(/)의 목록·제목·설명을 그대로 옮겼다(2026-12-09 홈 개편). 정적 생성(SSG) + 관리자 온디맨드 갱신.
// 예전 /?category= 주소는 proxy.ts가 대표 주제 경로(/topics/*)로, /?status=·/?sort= 같은 목록 주소는 이 페이지로 308 이동한다.
export const metadata: Metadata = {
  title: { absolute: EVENT_LIST_TITLE },
  description: EVENT_LIST_DESCRIPTION,
  // 새 행사 RSS 주소를 행사 목록에서도 알린다. 페이지마다 alternates를 새로 정하므로 루트 layout에 두면 사라진다(2026-11-15).
  alternates: { canonical: EVENT_LIST_PATH, types: { "application/rss+xml": EVENT_RSS_PATH } },
  robots: INDEXABLE_ROBOTS,
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: EVENT_LIST_PATH,
    siteName: SITE_NAME,
    title: EVENT_LIST_TITLE,
    description: EVENT_LIST_DESCRIPTION,
    images: SITE_OPEN_GRAPH_IMAGES,
  },
  twitter: {
    card: "summary_large_image",
    title: EVENT_LIST_TITLE,
    description: EVENT_LIST_DESCRIPTION,
    images: [SITE_OPEN_GRAPH_IMAGE_PATH],
  },
};

export default function EventListPage() {
  return <EventBrowsePage />;
}
