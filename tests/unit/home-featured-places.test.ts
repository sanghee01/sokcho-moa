import { describe, expect, it } from "vitest";
import {
  HOME_FEATURED_PLACE_LIMIT,
  canTurnOnHomeFeatured,
  selectHomeFeaturedPlaces,
} from "@/features/places/model/home-featured-places";
import type { Place } from "@/features/places/model/place";

let sequence = 0;

/** 빈 자리를 채울 수 있는 기본 장소: 운영 중, 분류 있음, 우리 사이트에 올린 사진(썸네일 있음)과 출처가 있다. 홈 노출은 꺼져 있다. */
function makePlace(overrides: Partial<Place> = {}): Place {
  sequence += 1;
  const slug = overrides.slug ?? `place-${sequence}`;
  return {
    id: `20000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`,
    slug,
    name: slug,
    category: "전시관",
    summary: null,
    address: "강원특별자치도 속초시 중앙로 1",
    latitude: 38.2,
    longitude: 128.59,
    imageUrl: `/places/${slug}.webp`,
    imageCredit: "사진: 테스트",
    imageSourceUrl: null,
    imageAlt: null,
    officialUrl: null,
    mapUrl: null,
    isPublished: true,
    activityCategory: "exhibition",
    tags: [],
    description: null,
    hoursSummary: null,
    closedSummary: null,
    priceSummary: null,
    phone: null,
    parkingSummary: null,
    cautions: [],
    bookingUrl: null,
    operationStatus: "open",
    statusNote: null,
    statusNoteUntil: null,
    verifiedOn: null,
    homeFeatured: false,
    ...overrides,
  };
}

function slugs(places: { slug: string }[]) {
  return places.map((place) => place.slug);
}

describe("selectHomeFeaturedPlaces", () => {
  it("관리자가 홈 노출을 켠 곳을 가볼만한 곳 목록 순서로 먼저 싣는다. 사진이 없어도 싣는다", () => {
    const water = makePlace({ slug: "water", activityCategory: "water", homeFeatured: true, imageUrl: null, imageCredit: null });
    const nature = makePlace({ slug: "nature", activityCategory: "nature", homeFeatured: true });
    const exhibition = makePlace({ slug: "exhibition", activityCategory: "exhibition", homeFeatured: true, imageUrl: "https://example.com/photo.jpg" });
    const view = makePlace({ slug: "view", activityCategory: "view", homeFeatured: true });
    expect(slugs(selectHomeFeaturedPlaces([view, exhibition, water, nature]))).toEqual(["nature", "water", "exhibition", "view"]);
  });

  it("홈 노출을 켰어도 운영 중이 아니거나 사이트에 보이지 않는 곳은 싣지 않는다", () => {
    const featured = { homeFeatured: true };
    const seasonal = makePlace({ ...featured, slug: "seasonal", operationStatus: "seasonal_closed" });
    const unclassified = makePlace({ ...featured, slug: "unclassified", activityCategory: null });
    const hidden = makePlace({ ...featured, slug: "hidden", isPublished: false });
    const open = makePlace({ ...featured, slug: "open" });
    expect(slugs(selectHomeFeaturedPlaces([seasonal, unclassified, hidden, open]))).toEqual(["open"]);
  });

  it("빈 자리는 아직 없는 분류마다 1곳씩(분류 순서) 운영 중이며 사진 있는 곳으로 채운다", () => {
    const featuredNature = makePlace({ slug: "featured-nature", name: "가", activityCategory: "nature", homeFeatured: true });
    const otherNature = makePlace({ slug: "other-nature", name: "나", activityCategory: "nature" });
    const waterNoPhoto = makePlace({ slug: "water-no-photo", name: "가", activityCategory: "water", imageUrl: null, imageCredit: null });
    const waterClosedSeason = makePlace({ slug: "water-seasonal", name: "나", activityCategory: "water", operationStatus: "seasonal_closed" });
    const water = makePlace({ slug: "water", name: "다", activityCategory: "water" });
    const exhibitionA = makePlace({ slug: "exhibition-a", name: "가", activityCategory: "exhibition" });
    const exhibitionB = makePlace({ slug: "exhibition-b", name: "나", activityCategory: "exhibition" });
    const view = makePlace({ slug: "view", activityCategory: "view" });
    const places = [view, exhibitionB, exhibitionA, water, waterClosedSeason, waterNoPhoto, otherNature, featuredNature];
    expect(slugs(selectHomeFeaturedPlaces(places))).toEqual(["featured-nature", "water", "exhibition-a", "view"]);
  });

  it("분류마다 1곳으로도 모자라면 남은 곳을 목록 순서로 채우고, 그래도 모자라면 있는 만큼만 싣는다", () => {
    const natureA = makePlace({ slug: "nature-a", name: "가", activityCategory: "nature" });
    const natureB = makePlace({ slug: "nature-b", name: "나", activityCategory: "nature" });
    const water = makePlace({ slug: "water", activityCategory: "water" });
    expect(slugs(selectHomeFeaturedPlaces([natureB, water, natureA]))).toEqual(["nature-a", "water", "nature-b"]);
    expect(selectHomeFeaturedPlaces([])).toEqual([]);
  });

  it(`홈 노출을 ${HOME_FEATURED_PLACE_LIMIT}곳보다 많이 켰어도 ${HOME_FEATURED_PLACE_LIMIT}곳만 싣는다`, () => {
    const places = ["a", "b", "c", "d", "e"].map((slug) => makePlace({ slug, homeFeatured: true }));
    expect(slugs(selectHomeFeaturedPlaces(places))).toEqual(["a", "b", "c", "d"]);
  });
});

describe("canTurnOnHomeFeatured", () => {
  it(`이미 ${HOME_FEATURED_PLACE_LIMIT}곳을 켰으면 다른 곳을 더 켜지 못한다`, () => {
    expect(canTurnOnHomeFeatured(HOME_FEATURED_PLACE_LIMIT - 1)).toBe(true);
    expect(canTurnOnHomeFeatured(HOME_FEATURED_PLACE_LIMIT)).toBe(false);
  });
});
