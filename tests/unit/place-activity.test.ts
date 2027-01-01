import { describe, expect, it } from "vitest";
import { placeFormSchema } from "@/features/places/admin/schemas";
import { selectEventsNearPlace, selectNearbyPlacesForEvent } from "@/features/events/model/location";
import { mapPlaceRow } from "@/features/places/mappers";
import {
  activityCategories,
  activityCategoryLabels,
  formatVerifiedOn,
  getPlaceMapUrl,
  listActivityCategories,
  parseCautions,
  selectActivityPlaces,
  selectSimilarPlaces,
} from "@/features/places/model/activity";
import { formatNearbyDistance } from "@/features/places/model/nearby-distance";
import type { Place } from "@/features/places/model/place";
import { getRegionFromAddress } from "@/features/places/model/region";
import { getVisibleStatusNote } from "@/features/places/model/place-status";
import { buildPlaceSeoDescription, buildPlaceSeoTitle, buildPlaceStructuredData } from "@/features/places/seo";
import { makeEvent, NOW } from "@/tests/unit/support/event-builder";

function makePlace(overrides: Partial<Place> = {}): Place {
  return {
    id: "20000000-0000-4000-8000-000000000001",
    slug: "sample-place",
    name: "샘플 전시관",
    category: "전시관",
    summary: "샘플 한 줄 소개입니다.",
    address: "강원특별자치도 속초시 중앙로 1",
    latitude: 38.2,
    longitude: 128.59,
    imageUrl: null,
    imageCredit: null,
    imageSourceUrl: null,
    imageAlt: null,
    officialUrl: "https://example.com/",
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

describe("selectActivityPlaces", () => {
  const water = makePlace({ id: "1", slug: "water", name: "워터파크", activityCategory: "water" });
  const museumB = makePlace({ id: "2", slug: "museum-b", name: "나 박물관" });
  const museumA = makePlace({ id: "3", slug: "museum-a", name: "가 박물관" });
  const seasonal = makePlace({ id: "4", slug: "seasonal", name: "가가 전시관", operationStatus: "seasonal_closed" });
  const closed = makePlace({ id: "5", slug: "closed", name: "끝난 전시관", operationStatus: "closed" });
  const nearbyOnly = makePlace({ id: "6", slug: "beach", name: "해변", activityCategory: null });
  const places = [museumB, closed, nearbyOnly, seasonal, museumA, water];

  it("분류가 있는 곳만 분류 순서, 정상 운영 먼저, 이름순으로 놓는다", () => {
    expect(selectActivityPlaces(places).map((place) => place.slug)).toEqual(["water", "museum-a", "museum-b", "seasonal"]);
  });

  it("운영을 끝낸 곳과 분류가 없는 곳은 목록에서 뺀다", () => {
    const slugs = selectActivityPlaces(places).map((place) => place.slug);
    expect(slugs).not.toContain("closed");
    expect(slugs).not.toContain("beach");
  });

  it("분류를 주면 그 분류만 고른다", () => {
    expect(selectActivityPlaces(places, "water").map((place) => place.slug)).toEqual(["water"]);
    expect(selectActivityPlaces(places, "marine")).toEqual([]);
  });

  it("장소가 있는 분류만 화면 순서대로 알려 준다", () => {
    expect(listActivityCategories(places)).toEqual(["water", "exhibition"]);
    expect(listActivityCategories([closed, nearbyOnly])).toEqual([]);
  });

  it("책방·북카페·도서관은 소품·기념품 다음, 분류 맨 끝이다", () => {
    expect(activityCategories.at(-3)).toBe("experience");
    expect(activityCategories.at(-2)).toBe("souvenir");
    expect(activityCategories.at(-1)).toBe("bookstore");
    expect(activityCategoryLabels.souvenir).toBe("소품·기념품");
    expect(activityCategoryLabels.bookstore).toBe("책방·북카페·도서관");
  });

  it("같은 분류의 다른 곳에서 자기 자신을 뺀다", () => {
    const current = selectActivityPlaces(places, "exhibition")[0];
    expect(selectSimilarPlaces(current, places).map((place) => place.slug)).toEqual(["museum-b", "seasonal"]);
    expect(selectSimilarPlaces(current, places, 1)).toHaveLength(1);
  });
});

describe("즐길거리 표시 값", () => {
  it("확인일은 날짜 문자열 그대로 읽어 달이 밀리지 않는다", () => {
    expect(formatVerifiedOn("2026-11-01")).toBe("2026년 11월 확인");
    expect(formatVerifiedOn("2026-01-31")).toBe("2026년 1월 확인");
    expect(formatVerifiedOn(null)).toBeNull();
    expect(formatVerifiedOn("2026/11/01")).toBeNull();
  });

  it("유의사항은 줄마다 나누고 빈 줄을 버린다", () => {
    expect(parseCautions("키 130cm 이상\n\n  예약 필수  \n")).toEqual(["키 130cm 이상", "예약 필수"]);
    expect(parseCautions(null)).toEqual([]);
  });

  // 목록 줄의 지역 이름은 지역 칩과 같은 기준(features/places/model/region.ts)으로 정한다. 주소만 보던 getPlaceDistrictLabel을 지역 판정으로 합쳤다(2026-11-22).
  it("주소에서 시·군으로 지역을 정한다", () => {
    expect(getRegionFromAddress("강원특별자치도 고성군 토성면 미시령옛길 1153")).toBe("goseong");
    expect(getRegionFromAddress("강원특별자치도 속초시 중앙로 338")).toBe("sokcho");
    expect(getRegionFromAddress(null)).toBeNull();
  });
});

describe("mapPlaceRow", () => {
  const row = {
    id: "20000000-0000-4000-8000-000000000001",
    slug: "sample-place",
    name: "샘플 전시관",
    category: "전시관",
    summary: null,
    address: null,
    latitude: 38.2,
    longitude: 128.59,
    image_url: null,
    image_credit: null,
    image_source_url: null,
    image_alt: null,
    official_url: null,
    map_url: null,
    is_published: true,
    activity_category: "exhibition",
    tags: ["indoor", "pets"],
    description: null,
    hours_summary: null,
    closed_summary: null,
    price_summary: null,
    phone: null,
    parking_summary: null,
    cautions: "키 130cm 이상\n예약 필수",
    booking_url: null,
    operation_status: "seasonal_closed",
    status_note: null,
    status_note_until: null,
    verified_on: "2026-11-21",
    home_featured: false,
    created_at: "2026-11-21T00:00:00.000Z",
    updated_at: "2026-11-21T00:00:00.000Z",
  };

  it("분류·태그·운영 상태를 정해진 값으로 좁히고 유의사항을 나눈다", () => {
    expect(mapPlaceRow(row)).toMatchObject({
      activityCategory: "exhibition",
      tags: ["indoor"],
      cautions: ["키 130cm 이상", "예약 필수"],
      operationStatus: "seasonal_closed",
      verifiedOn: "2026-11-21",
    });
  });

  it("모르는 분류는 즐길거리에 올리지 않고, 모르는 운영 상태는 정상으로 본다", () => {
    expect(mapPlaceRow({ ...row, activity_category: "cafe", operation_status: "unknown" })).toMatchObject({ activityCategory: null, operationStatus: "open" });
  });
});

describe("placeFormSchema의 즐길거리 값", () => {
  const input = {
    slug: "sample-place",
    name: "샘플 전시관",
    category: "전시관",
    summary: "",
    address: "",
    latitude: "38.2",
    longitude: "128.59",
    imageUrl: "",
    imageCredit: "",
    imageSourceUrl: "",
    imageAlt: "",
    officialUrl: "",
    mapUrl: "",
    isPublished: true,
    activityCategory: "",
    tags: [],
    description: "",
    hoursSummary: "",
    closedSummary: "",
    priceSummary: "",
    phone: "",
    parkingSummary: "",
    cautions: "",
    bookingUrl: "",
    operationStatus: "open",
    statusNote: "",
    statusNoteUntil: "",
    verifiedOn: "",
  };

  it("분류를 비우면 null(사이트에 보이지 않음)로 받는다", () => {
    expect(placeFormSchema.parse(input)).toMatchObject({ activityCategory: null, tags: [], verifiedOn: null, bookingUrl: null });
  });

  it("정해진 분류·태그·날짜를 받는다", () => {
    const parsed = placeFormSchema.parse({ ...input, activityCategory: "water", tags: ["indoor", "kids"], verifiedOn: "2026-11-21", bookingUrl: "https://example.com/book" });
    expect(parsed).toMatchObject({ activityCategory: "water", tags: ["indoor", "kids"], verifiedOn: "2026-11-21", bookingUrl: "https://example.com/book" });
    expect(placeFormSchema.parse({ ...input, activityCategory: "bookstore" }).activityCategory).toBe("bookstore");
  });

  it("모르는 분류·태그·운영 상태, 틀린 날짜, http가 아닌 예매 주소는 거부한다", () => {
    expect(placeFormSchema.safeParse({ ...input, activityCategory: "cafe" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...input, tags: ["pets"] }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...input, operationStatus: "unknown" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...input, verifiedOn: "2026-13-40" }).success).toBe(false);
    // 없는 날짜는 Date.parse가 다음 달로 넘겨 통과시켰고, DB가 거부해 "저장하지 못했습니다"만 보였다(2026-11-22 리뷰).
    expect(placeFormSchema.safeParse({ ...input, verifiedOn: "2026-02-31" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...input, statusNoteUntil: "2026-11-31" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...input, bookingUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});

describe("selectEventsNearPlace", () => {
  const place = { latitude: 38.2, longitude: 128.59 };

  it("300m 안에서 지금 참여할 수 있는 행사를 가까운 순으로 고른다", () => {
    const here = makeEvent({ id: "here", slug: "here", latitude: 38.2001, longitude: 128.59 });
    const near = makeEvent({ id: "near", slug: "near", latitude: 38.202, longitude: 128.59 });
    const far = makeEvent({ id: "far", slug: "far", latitude: 38.21, longitude: 128.59 });
    expect(selectEventsNearPlace(place, [far, near, here], 4, NOW).map((event) => event.slug)).toEqual(["here", "near"]);
  });

  it("끝난 행사와 좌표를 알 수 없는 행사는 고르지 않는다", () => {
    const ended = makeEvent({ id: "ended", slug: "ended", latitude: 38.2, longitude: 128.59, eventStartAt: "2026-06-01T00:00:00.000Z", eventEndAt: "2026-06-02T00:00:00.000Z" });
    const unknown = makeEvent({ id: "unknown", slug: "unknown", latitude: null, longitude: null, locationName: "속초시 일원" });
    expect(selectEventsNearPlace(place, [ended, unknown], 4, NOW)).toEqual([]);
  });
});

describe("즐길거리 구조화 데이터", () => {
  const place = selectActivityPlaces([makePlace({ tags: ["free"], phone: "033-000-0000", hoursSummary: "매일 10:00~18:00", priceSummary: "무료" })])[0];

  it("운영시간과 별점은 넣지 않고 주소·좌표·공식 주소만 알린다", () => {
    const data = buildPlaceStructuredData(place, "https://sokchomoa.com");
    expect(data).toMatchObject({
      "@type": "TouristAttraction",
      name: "샘플 전시관",
      url: "https://sokchomoa.com/places/sample-place",
      sameAs: ["https://example.com/"],
      isAccessibleForFree: true,
    });
    expect(data).not.toHaveProperty("openingHoursSpecification");
    expect(data).not.toHaveProperty("aggregateRating");
  });

  // 상시 요금·운영시간·주차처럼 데이터에 실제로 있는 사실은 140자 안에서 문장 단위로 보여 주고, 날짜가 든 시즌 정보만 뺀다(2026-12-06 SEO 개선).
  it("검색 결과 설명은 이름·소개와 상시 핵심 사실을 담고, 날짜가 든 시즌 값은 넣지 않는다", () => {
    const description = buildPlaceSeoDescription(place);
    expect(description).toBe("속초 샘플 전시관: 샘플 한 줄 소개입니다. 입장 무료, 운영시간 매일 10:00~18:00. 위치 정보를 확인하세요.");
    const seasonal = selectActivityPlaces([makePlace({
      hoursSummary: "시즌별로 다름. 2026.10.12~2027.3.1은 주간권 10:00~17:00",
      priceSummary: "주간권 정상요금 대인 57,000원(2026.10.12~12.10 기준)",
      parkingSummary: "무료",
    })])[0];
    const seasonalDescription = buildPlaceSeoDescription(seasonal);
    expect(seasonalDescription).toContain("무료 주차");
    expect(seasonalDescription).toContain("시즌별 요금");
    expect(seasonalDescription).not.toContain("2026.10.12");
    expect(seasonalDescription).not.toContain("57,000원");
  });

  it("값이 없는 항목은 설명에서 빼고, 마침표 없는 소개에는 마침표를 붙인다", () => {
    const bare = selectActivityPlaces([makePlace({ summary: "바위 능선", hoursSummary: null, priceSummary: null, parkingSummary: "유료" })])[0];
    expect(buildPlaceSeoDescription(bare)).toBe("속초 샘플 전시관: 바위 능선. 유료 주차. 위치 정보를 확인하세요.");
  });

  // 제목은 이 페이지에 있는 항목만 약속하고, 무료 입장·상시 대표 요금·짧은 운영시간 같은 사실이 있으면 바로 드러낸다(2026-12-06 SEO 개선).
  it("검색 결과 제목은 이 페이지에 있는 사실과 항목만 쓴다", () => {
    expect(buildPlaceSeoTitle(place)).toBe("샘플 전시관 입장 무료 · 매일 10:00~18:00 안내");
    const priceOnly = selectActivityPlaces([makePlace({ hoursSummary: null, priceSummary: "무료" })])[0];
    expect(buildPlaceSeoTitle(priceOnly)).toBe("샘플 전시관 입장 무료 · 위치 안내");
    const bare = selectActivityPlaces([makePlace({ hoursSummary: null, priceSummary: null })])[0];
    expect(buildPlaceSeoTitle(bare)).toBe("샘플 전시관 위치 안내");
  });
});

// 날짜가 든 운영 안내는 끝나는 날이 지나면 숨긴다(2026-11-22 사용자 결정). 하루의 끝은 서울 기준 자정이다.
describe("getVisibleStatusNote", () => {
  const note = "제트보트는 12월 10일까지만 운영합니다.";

  it("끝나는 날이 없으면 늘 보인다", () => {
    expect(getVisibleStatusNote(makePlace({ statusNote: note }), new Date("2030-01-01T00:00:00Z"))).toBe(note);
  });

  it("끝나는 날 서울 자정 전까지 보이고, 자정이 지나면 숨긴다", () => {
    const place = makePlace({ statusNote: note, statusNoteUntil: "2026-12-10" });
    expect(getVisibleStatusNote(place, new Date("2026-12-10T14:59:59Z"))).toBe(note);
    expect(getVisibleStatusNote(place, new Date("2026-12-10T15:00:00Z"))).toBeNull();
  });

  it("안내가 없으면 끝나는 날과 상관없이 없다", () => {
    expect(getVisibleStatusNote(makePlace({ statusNoteUntil: "2026-12-10" }), new Date("2026-12-01T00:00:00Z"))).toBeNull();
  });
});

// 길찾기(하단 바)와 주소 아래 "네이버 지도" 링크가 같은 주소를 쓴다(2026-11-29).
describe("getPlaceMapUrl", () => {
  it("저장된 지도 주소가 있으면 그대로 쓴다", () => {
    expect(getPlaceMapUrl(makePlace({ mapUrl: "https://naver.me/abc" }))).toBe("https://naver.me/abc");
  });

  it("저장된 지도 주소가 없으면 이름과 좌표로 네이버 지도 주소를 만든다", () => {
    const url = getPlaceMapUrl(makePlace({ mapUrl: null }));
    expect(url).toMatch(/^https:\/\/map\.naver\.com\//);
    expect(url).toContain(encodeURIComponent("샘플 전시관"));
  });
});

describe("행사 상세 주변 명소", () => {
  const venue = { latitude: 38.2, longitude: 128.59 };

  function candidate(slug: string, distanceKm: number, overrides: Partial<Place> = {}) {
    const latitude = venue.latitude + distanceKm * 180 / (Math.PI * 6371);
    return makePlace({ ...venue, latitude, slug, ...overrides });
  }

  it("행사 좌표가 없거나 2km 안에 후보가 없으면 비운다", () => {
    expect(selectNearbyPlacesForEvent(null, [candidate("nearby", 0.1)])).toEqual([]);
    expect(selectNearbyPlacesForEvent(venue, [candidate("outside", 2.01)])).toEqual([]);
  });

  it("같은 시설과 비공개·분류 없음·운영 종료·좌표 없는 장소를 제외하고 2km까지 채운다", () => {
    const places = [
      candidate("same-facility", 0.0299),
      candidate("nearby", 0.0301),
      candidate("private", 0.2, { isPublished: false }),
      candidate("uncategorized", 0.3, { activityCategory: null }),
      candidate("closed", 0.4, { operationStatus: "closed" }),
      candidate("missing-coordinates", 0.5, { latitude: Number.NaN }),
      candidate("outer-far", 1.99),
      candidate("outer-near", 1.01),
      candidate("outside", 2.01),
    ];
    expect(selectNearbyPlacesForEvent(venue, places).map(({ place }) => place.slug))
      .toEqual(["nearby", "outer-near", "outer-far"]);
  });

  it("1km 안에서 채울 수 있으면 거리순 네 곳만 고르고 동률은 기존 목록 순서를 따른다", () => {
    const places = [
      candidate("outside-first-radius", 1.01),
      candidate("farthest", 0.999),
      candidate("fifth", 0.9),
      candidate("tied-later", 0.5, { name: "나" }),
      candidate("closest", 0.15),
      candidate("tied-first", 0.5, { name: "가" }),
    ];
    expect(selectNearbyPlacesForEvent(venue, places).map(({ place }) => place.slug))
      .toEqual(["closest", "tied-first", "tied-later", "fifth"]);
  });

  it.each([
    [0.04, "40m"],
    [0.29, "290m"],
    [0.95, "950m"],
    [0.996, "1.0km"],
    [1, "1.0km"],
    [1.24, "1.2km"],
  ])("직선거리 %s를 %s로 표기한다", (distanceKm, expected) => {
    expect(formatNearbyDistance(distanceKm)).toBe(expected);
  });
});
