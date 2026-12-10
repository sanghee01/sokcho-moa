import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ActivityPlace } from "@/features/places/model/place";

// next/image와 TransitionLink는 Next.js 런타임 밖 unit test에서 단순 img/a 태그로 치환해 실제 alt 속성 출력을 검증한다.
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => createElement("img", { src, alt }),
}));

vi.mock("@/components/ui/transition-link", () => ({
  TransitionLink: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children),
}));

import { EventImagePlaceholder } from "@/features/events/components/event-image-placeholder";
import { PosterBackdrop } from "@/features/events/components/poster-backdrop";
import { ActivityPlaceRow } from "@/features/places/components/activity-place-row";
import { PlaceMapCard } from "@/features/places/components/place-map-card";

function makeActivityPlace(overrides: Partial<ActivityPlace> = {}): ActivityPlace {
  return {
    id: "20000000-0000-4000-8000-000000000001",
    slug: "yeongrang-lake",
    name: "영랑호",
    category: "호수",
    summary: "범바위·보광사·습지공원을 잇는 둘레 약 8km 호수",
    address: "강원특별자치도 속초시 영랑호반길 140",
    latitude: 38.22,
    longitude: 128.58,
    imageUrl: "/places/yeongrang-lake.webp",
    imageCredit: "사진: 홍길동, CC BY-SA 4.0",
    imageSourceUrl: "https://example.com/photo",
    imageAlt: "벚꽃 너머로 보이는 영랑호와 설악산",
    officialUrl: null,
    mapUrl: null,
    isPublished: true,
    activityCategory: "nature",
    tags: ["free"],
    description: null,
    hoursSummary: null,
    closedSummary: null,
    priceSummary: "무료",
    phone: null,
    parkingSummary: "무료",
    cautions: [],
    bookingUrl: null,
    operationStatus: "open",
    statusNote: null,
    statusNoteUntil: null,
    verifiedOn: "2026-11-22",
    homeFeatured: false,
    ...overrides,
  };
}

function extractImageAlts(html: string) {
  const alts: string[] = [];
  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    const altMatch = /\balt="([^"]*)"/.exec(match[0]);
    alts.push(altMatch === null ? "" : altMatch[1]);
  }
  return alts;
}

describe("콘텐츠·썸네일 이미지 alt 속성", () => {
  it("명소 목록·추천 카드(ActivityPlaceRow) 썸네일에 장면 설명 또는 장소명 alt를 채운다", () => {
    const withAltHtml = renderToStaticMarkup(
      createElement(ActivityPlaceRow, { place: makeActivityPlace(), contentSource: "similar_places" }),
    );
    expect(extractImageAlts(withAltHtml)).toEqual(["벚꽃 너머로 보이는 영랑호와 설악산"]);

    const fallbackAltHtml = renderToStaticMarkup(
      createElement(ActivityPlaceRow, { place: makeActivityPlace({ imageAlt: null }), contentSource: "place_list" }),
    );
    expect(extractImageAlts(fallbackAltHtml)).toEqual(["영랑호"]);
  });

  it("지도 명소 카드(PlaceMapCard) 이미지에 장면 설명 또는 장소명 alt를 채운다", () => {
    const html = renderToStaticMarkup(createElement(PlaceMapCard, { place: makeActivityPlace() }));
    expect(extractImageAlts(html)).toEqual(["벚꽃 너머로 보이는 영랑호와 설악산"]);
  });

  it("행사 포스터 배경(PosterBackdrop)과 기본 포스터(EventImagePlaceholder)도 빈 alt를 출력하지 않는다", () => {
    const backdropWithImage = renderToStaticMarkup(
      createElement(PosterBackdrop, { imageUrl: "https://example.com/poster.webp", title: "속초 여름축제" }),
    );
    expect(extractImageAlts(backdropWithImage)).toEqual(["속초 여름축제 포스터 배경"]);

    const backdropFallback = renderToStaticMarkup(
      createElement(PosterBackdrop, { imageUrl: null, title: "속초 여름축제" }),
    );
    expect(extractImageAlts(backdropFallback)).toEqual(["속초 여름축제 포스터 배경"]);

    const defaultPlaceholder = renderToStaticMarkup(createElement(EventImagePlaceholder));
    expect(extractImageAlts(defaultPlaceholder)).toEqual(["속초모아 행사 기본 포스터"]);
  });
});
