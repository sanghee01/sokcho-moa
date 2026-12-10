import { describe, expect, it } from "vitest";
import { HOME_FEATURED_PLACE_SLUGS, selectHomeFeaturedPlaces } from "@/features/places/model/home-featured-places";
import type { Place } from "@/features/places/model/place";

let sequence = 0;

/** 홈에 실을 수 있는 기본 장소: 운영 중, 분류 있음, 우리 사이트에 올린 사진(썸네일 있음)과 출처가 있다. */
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
    ...overrides,
  };
}

function slugs(places: { slug: string }[]) {
  return places.map((place) => place.slug);
}

describe("selectHomeFeaturedPlaces", () => {
  it("운영자가 고른 장소를 정한 순서대로 4곳 보여 준다", () => {
    const places = ["d", "c", "b", "a", "e"].map((slug) => makePlace({ slug }));
    expect(slugs(selectHomeFeaturedPlaces(places, ["a", "b", "c", "d"]))).toEqual(["a", "b", "c", "d"]);
  });

  it("고른 곳이 없거나 운영 중이 아니면 건너뛰고, 모자란 자리는 운영 중이며 사진 있는 다른 곳으로 채운다", () => {
    const picked = makePlace({ slug: "picked" });
    const seasonal = makePlace({ slug: "seasonal", operationStatus: "seasonal_closed" });
    const noPhoto = makePlace({ slug: "no-photo", imageUrl: null, imageCredit: null });
    const noCredit = makePlace({ slug: "no-credit", imageCredit: null });
    const externalPhoto = makePlace({ slug: "external-photo", imageUrl: "https://example.com/photo.jpg" }); // 썸네일이 없어 카드에 사진이 안 보임
    const unclassified = makePlace({ slug: "unclassified", activityCategory: null });
    const fillA = makePlace({ slug: "fill-a", name: "가 전시관" });
    const fillB = makePlace({ slug: "fill-b", name: "나 전시관" });
    const fillC = makePlace({ slug: "fill-c", name: "다 전시관" });
    const places = [fillC, fillB, fillA, picked, seasonal, noPhoto, noCredit, externalPhoto, unclassified];
    const selected = selectHomeFeaturedPlaces(places, ["missing", "seasonal", "picked"]);
    expect(slugs(selected)).toEqual(["picked", "fill-a", "fill-b", "fill-c"]);
  });

  it("운영자가 고른 곳은 사진이 없어도 운영 중이면 싣는다", () => {
    const noPhoto = makePlace({ slug: "no-photo", imageUrl: null, imageCredit: null });
    const externalPhoto = makePlace({ slug: "external-photo", imageUrl: "https://example.com/photo.jpg" });
    const fill = makePlace({ slug: "fill" });
    const selected = selectHomeFeaturedPlaces([fill, externalPhoto, noPhoto], ["no-photo", "external-photo"]);
    expect(slugs(selected)).toEqual(["no-photo", "external-photo", "fill"]);
  });

  it("모자란 자리를 채우는 장소는 사진이 없으면 고르지 않는다", () => {
    const picked = makePlace({ slug: "picked" });
    const noPhoto = makePlace({ slug: "no-photo", name: "가 전시관", imageUrl: null, imageCredit: null });
    const withPhoto = makePlace({ slug: "with-photo", name: "나 전시관" });
    expect(slugs(selectHomeFeaturedPlaces([withPhoto, noPhoto, picked], ["picked"]))).toEqual(["picked", "with-photo"]);
  });

  it("같은 장소를 두 번 적어도 한 번만 보여 주고, 채울 장소가 모자라면 있는 만큼만 돌려준다", () => {
    const only = makePlace({ slug: "only" });
    expect(slugs(selectHomeFeaturedPlaces([only], ["only", "only"]))).toEqual(["only"]);
    expect(selectHomeFeaturedPlaces([], ["only"])).toEqual([]);
  });

  it("설정 파일에는 서로 다른 장소 4곳을 적는다", () => {
    expect(new Set(HOME_FEATURED_PLACE_SLUGS).size).toBe(4);
  });
});
