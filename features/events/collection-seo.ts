import { EVENT_LIST_PATH } from "@/features/events/model/browse-url";
import type { Event } from "@/features/events/model/event";
import {
  EVENT_LIST_DESCRIPTION,
  EVENT_LIST_HEADING,
  SITE_NAME,
} from "@/lib/seo/site-identity";

interface BreadcrumbEntry {
  name: string;
  url: string;
}

/**
 * 행사 모음 페이지(월별 페이지, 행사 목록)의 구조화 데이터. 페이지(CollectionPage)가 화면에 보이는 행사 상세 목록(ItemList)을 담고,
 * 경로(BreadcrumbList)를 잇는다. 행사 하나하나의 Event 데이터는 상세 페이지가 맡는다.
 */
export function buildEventCollectionStructuredData({
  pageUrl,
  homeUrl,
  name,
  description,
  events,
  breadcrumbs,
}: {
  pageUrl: string;
  homeUrl: string;
  name: string;
  description: string;
  events: Pick<Event, "slug" | "title">[];
  breadcrumbs: BreadcrumbEntry[];
}) {
  const listId = `${pageUrl}#events`;
  const breadcrumbId = `${pageUrl}#breadcrumb`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#collection`,
        url: pageUrl,
        name,
        description,
        inLanguage: "ko-KR",
        isPartOf: { "@id": `${homeUrl}#website` },
        breadcrumb: { "@id": breadcrumbId },
        mainEntity: { "@id": listId },
      },
      {
        "@type": "ItemList",
        "@id": listId,
        numberOfItems: events.length,
        itemListElement: events.map((event, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: new URL(`/events/${event.slug}`, homeUrl).toString(),
          name: event.title,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": breadcrumbId,
        itemListElement: breadcrumbs.map((breadcrumb, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: breadcrumb.name,
          item: breadcrumb.url,
        })),
      },
    ],
  };
}

/**
 * 행사 목록(/events)의 구조화 데이터. 목록은 첫 화면(필터 없는 진행중 목록, 기본 정렬) 순서대로 담는다.
 * ?status=closed 같은 필터 주소도 canonical이 /events라 같은 데이터를 쓴다(2026-12-11 SEO 점검).
 */
export function buildEventListStructuredData(events: Pick<Event, "slug" | "title">[], siteUrl: string) {
  const homeUrl = new URL("/", siteUrl).toString();
  const pageUrl = new URL(EVENT_LIST_PATH, homeUrl).toString();

  return buildEventCollectionStructuredData({
    pageUrl,
    homeUrl,
    name: EVENT_LIST_HEADING,
    description: EVENT_LIST_DESCRIPTION,
    events,
    breadcrumbs: [
      { name: SITE_NAME, url: homeUrl },
      { name: EVENT_LIST_HEADING, url: pageUrl },
    ],
  });
}
