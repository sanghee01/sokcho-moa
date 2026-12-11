import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/env", () => ({
  getPublicEnv: () => ({
    NEXT_PUBLIC_SITE_URL: "https://sokcho-moa.vercel.app",
  }),
}));

// sitemap은 즐길거리 장소도 함께 읽는다(2026-11-21). 이 test는 행사 쪽만 보므로 장소는 없는 것으로 둔다.
vi.mock("@/features/places/queries", () => ({
  getPublicPlaces: vi.fn(async () => []),
}));

vi.mock("@/features/events/queries", () => ({
  getAllPublicEvents: vi.fn(async () => []),
}));

vi.mock("next/image", () => ({
  default: () => null,
}));

vi.mock("@/features/events/components/browse/event-sort", () => ({
  EventSort: () => null,
}));

vi.mock("@/components/ui/transition-link", () => ({
  TransitionLink: () => null,
}));

import { metadata as eventListMetadata } from "@/app/(event-browse)/events/page";
import { metadata as homeMetadata } from "@/app/page";
import sitemap from "@/app/sitemap";
import {
  generateMetadata as generateTopicMetadata,
  generateStaticParams,
} from "@/app/(event-browse)/topics/[topic]/page";
import { EventBrowsePage } from "@/features/events/components/browse/event-browse-page";
import { eventCategories } from "@/features/events/model/taxonomy";
import {
  eventTopics,
  findEventTopicByCategory,
  findEventTopicBySlug,
} from "@/features/events/model/topics";
import { getAllPublicEvents } from "@/features/events/queries";
import { buildTopicStructuredData } from "@/features/events/topic-seo";
import { makeEvent } from "@/tests/unit/support/event-builder";

describe("event topic SEO", () => {
  it("모든 공개 주제를 중복 없는 대표 경로로 제공한다", () => {
    expect(eventTopics.map((topic) => topic.category)).toEqual(eventCategories);
    expect(new Set(eventTopics.map((topic) => topic.slug)).size).toBe(eventTopics.length);
    expect(eventTopics.every((topic) => topic.path === `/topics/${topic.slug}`)).toBe(true);
    expect(generateStaticParams()).toEqual(
      eventCategories.map((topic) => ({ topic })),
    );
  });

  it("slug와 기존 category 쿼리를 같은 주제 정의로 연결한다", () => {
    expect(findEventTopicBySlug("festival")).toBe(findEventTopicByCategory("festival"));
    expect(findEventTopicBySlug("unknown")).toBeUndefined();
    expect(findEventTopicByCategory(undefined)).toBeUndefined();
  });

  it("주제 페이지에 고유 metadata와 self-canonical을 제공한다", async () => {
    const metadata = await generateTopicMetadata({
      params: Promise.resolve({ topic: "festival" }),
      searchParams: Promise.resolve({ when: "month" }),
    });

    expect(metadata).toMatchObject({
      title: "속초 축제 일정·기간·장소",
      description: expect.stringContaining("속초"),
      alternates: { canonical: "/topics/festival" },
      openGraph: {
        url: "/topics/festival",
        siteName: "속초모아",
        title: "속초 축제 일정·기간·장소",
      },
    });
  });

  // 2026-11-06 사용자 결정: 화면의 소개 문장은 쓸모없는 글이라 뺐다(검색 노출에 약간 불리할 수 있음을 알고 결정).
  // 주제별 고유 제목(h1)은 화면 읽기 프로그램·검색엔진용으로 남긴다. 검색 결과 설명은 topics.ts의 description(메타 설명)이 맡는다.
  it("주제 페이지에 고유 제목(h1)을 두고 화면에는 소개 문장을 쓰지 않는다", async () => {
    const topic = findEventTopicBySlug("performance");
    expect(topic).toBeDefined();

    const page = await EventBrowsePage({
      topic,
    });
    const html = renderToStaticMarkup(page);

    expect(html).toMatch(/<h1[^>]*>속초 공연 한눈에 보기<\/h1>/);
    expect(html).not.toContain("가까운 공연부터 예정된 무대까지");
  });

  it("없는 주제는 metadata 생성 단계에서 404로 중단한다", async () => {
    await expect(
      generateTopicMetadata({
        params: Promise.resolve({ topic: "unknown" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  // 2026-12-09 홈 개편: 예전 홈의 제목("속초 행사·축제 일정")은 행사 목록(/events)이 넘겨받고, 홈은 브랜드 중심 제목을 쓴다.
  // 2026-12-11 오너 요청: 다른 페이지처럼 "검색어 | 브랜드" 순서로 바꿨다.
  it("행사 목록은 검색어가 앞선 제목과 /events canonical을 사용한다", () => {
    expect(eventListMetadata).toMatchObject({
      title: { absolute: "속초 행사·축제 일정 | 속초모아" },
      // 목록에는 다음 달 이후 행사도 있고 "이번 주"는 홈 구역 이름이라 설명에서 뺐다(2026-12-11 PR #15 리뷰).
      description: "속초 행사·축제·공연·체험·교육·전시 일정을 날짜·장소·신청 정보와 함께 모아 보여 줍니다. 진행 중이거나 곧 열리는 속초 행사를 확인하세요.",
      alternates: { canonical: "/events" },
      openGraph: { title: "속초 행사·축제 일정 | 속초모아", description: "속초 행사·축제·공연·체험·교육·전시 일정을 날짜·장소·신청 정보와 함께 모아 보여 줍니다. 진행 중이거나 곧 열리는 속초 행사를 확인하세요." },
      twitter: { title: "속초 행사·축제 일정 | 속초모아", description: "속초 행사·축제·공연·체험·교육·전시 일정을 날짜·장소·신청 정보와 함께 모아 보여 줍니다. 진행 중이거나 곧 열리는 속초 행사를 확인하세요." },
    });
  });

  it("행사 목록 HTML에 첫 화면 진행중 행사 순서대로 CollectionPage·ItemList·BreadcrumbList를 담는다", async () => {
    const now = new Date();
    const day = 24 * 60 * 60 * 1000;
    vi.mocked(getAllPublicEvents).mockResolvedValueOnce([
      makeEvent({ slug: "later", title: "나중 행사", eventStartAt: new Date(now.getTime() + 5 * day).toISOString(), eventEndAt: new Date(now.getTime() + 6 * day).toISOString() }),
      makeEvent({ slug: "sooner", title: "곧 행사", eventStartAt: new Date(now.getTime() + 2 * day).toISOString(), eventEndAt: new Date(now.getTime() + 3 * day).toISOString() }),
      makeEvent({ slug: "ended", title: "끝난 행사", eventStartAt: new Date(now.getTime() - 6 * day).toISOString(), eventEndAt: new Date(now.getTime() - 5 * day).toISOString() }),
    ]);

    const html = renderToStaticMarkup(await EventBrowsePage({}));
    const json = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1];
    expect(json).toBeDefined();
    const pageUrl = "https://sokcho-moa.vercel.app/events";

    expect(JSON.parse(json!)["@graph"]).toEqual([
      expect.objectContaining({ "@type": "CollectionPage", url: pageUrl, mainEntity: { "@id": `${pageUrl}#events` } }),
      expect.objectContaining({
        "@type": "ItemList",
        itemListElement: [
          { "@type": "ListItem", position: 1, url: "https://sokcho-moa.vercel.app/events/sooner", name: "곧 행사" },
          { "@type": "ListItem", position: 2, url: "https://sokcho-moa.vercel.app/events/later", name: "나중 행사" },
        ],
      }),
      expect.objectContaining({
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "속초모아", item: "https://sokcho-moa.vercel.app/" },
          { "@type": "ListItem", position: 2, name: "속초 행사·축제 일정", item: pageUrl },
        ],
      }),
    ]);
  });

  it("홈은 행사 목록과 다른 제목으로 대표 경로(/)를 canonical로 사용한다", () => {
    expect(homeMetadata).toMatchObject({ alternates: { canonical: "/" } });
    expect(homeMetadata.title).not.toEqual(eventListMetadata.title);
    expect(homeMetadata.description).not.toEqual(eventListMetadata.description);
  });

  it("CollectionPage와 BreadcrumbList를 같은 대표 URL로 연결한다", () => {
    const topic = findEventTopicBySlug("experience");
    expect(topic).toBeDefined();

    const result = buildTopicStructuredData(
      topic!,
      "https://sokcho-moa.vercel.app",
    );

    expect(result["@graph"]).toEqual([
      expect.objectContaining({
        "@type": "CollectionPage",
        url: "https://sokcho-moa.vercel.app/topics/experience",
        name: "속초 체험 프로그램 한눈에 보기",
        breadcrumb: {
          "@id": "https://sokcho-moa.vercel.app/topics/experience#breadcrumb",
        },
      }),
      expect.objectContaining({
        "@type": "BreadcrumbList",
        "@id": "https://sokcho-moa.vercel.app/topics/experience#breadcrumb",
        itemListElement: expect.arrayContaining([
          expect.objectContaining({ position: 1, name: "속초모아" }),
          expect.objectContaining({ position: 2, name: "속초 체험" }),
        ]),
      }),
    ]);
  });

  it("사이트맵에는 필터 조합 없이 6개 대표 주제 URL만 포함한다", async () => {
    const entries = await sitemap();
    const topicUrls = entries
      .map((entry) => entry.url)
      .filter((url) => url.includes("/topics/"));

    expect(topicUrls).toEqual(
      eventTopics.map((topic) => `https://sokcho-moa.vercel.app${topic.path}`),
    );
    expect(topicUrls.every((url) => !url.includes("?"))).toBe(true);
  });
});
