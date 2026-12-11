import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ActivityCategory, ActivityTag, OperationStatus } from "@/features/places/model/activity";
import type { ActivityPlace } from "@/features/places/model/place";
import { buildPlaceSeoDescription, buildPlaceSeoTitle } from "@/features/places/seo";
import { SITE_NAME } from "@/lib/seo/site-identity";

interface CatalogAttraction {
  slug: string;
  name: string;
  address?: string | null;
}

interface CatalogActivityPlace {
  slug: string;
  catalogSlug?: string;
  name?: string;
  activityCategory: ActivityCategory;
  tags: ActivityTag[];
  summary: string | null;
  description: string | null;
  address?: string | null;
  latitude: number;
  longitude: number;
  imageUrl?: string | null;
  imageCredit?: string | null;
  imageSourceUrl?: string | null;
  imageAlt?: string | null;
  officialUrl: string | null;
  bookingUrl: string | null;
  hoursSummary: string | null;
  closedSummary: string | null;
  priceSummary: string | null;
  phone: string | null;
  parkingSummary: string | null;
  cautions: string[];
  operationStatus: OperationStatus;
  statusNote: string | null;
  statusNoteUntil: string | null;
  verifiedOn: string | null;
}

function loadCatalogActivityPlaces(): ActivityPlace[] {
  const attractionsPath = path.join(process.cwd(), "data", "attractions.json");
  const activityPlacesPath = path.join(process.cwd(), "data", "activity-places.json");
  const attractions = JSON.parse(fs.readFileSync(attractionsPath, "utf8")) as { accepted: CatalogAttraction[] };
  const activityCatalog = JSON.parse(fs.readFileSync(activityPlacesPath, "utf8")) as { places: CatalogActivityPlace[] };
  const bySlug = new Map(attractions.accepted.map((item) => [item.slug, item]));

  return activityCatalog.places.map((item, index) => {
    const base = bySlug.get(item.catalogSlug ?? item.slug);
    return {
      id: item.slug === "jinburyeong-art-museum"
        ? "20000000-0000-4000-8000-000000000084"
        : `20000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      slug: item.slug,
      name: item.name ?? base?.name ?? item.slug,
      category: item.activityCategory,
      summary: item.summary ?? null,
      address: item.address ?? base?.address ?? null,
      latitude: item.latitude,
      longitude: item.longitude,
      imageUrl: item.imageUrl ?? null,
      imageCredit: item.imageCredit ?? null,
      imageSourceUrl: item.imageSourceUrl ?? null,
      imageAlt: item.imageAlt ?? null,
      officialUrl: item.officialUrl ?? null,
      mapUrl: null,
      isPublished: true,
      activityCategory: item.activityCategory,
      tags: item.tags ?? [],
      description: item.description ?? null,
      hoursSummary: item.hoursSummary ?? null,
      closedSummary: item.closedSummary ?? null,
      priceSummary: item.priceSummary ?? null,
      phone: item.phone ?? null,
      parkingSummary: item.parkingSummary ?? null,
      cautions: item.cautions ?? [],
      bookingUrl: item.bookingUrl ?? null,
      operationStatus: item.operationStatus ?? "open",
      statusNote: item.statusNote ?? null,
      statusNoteUntil: item.statusNoteUntil ?? null,
      verifiedOn: item.verifiedOn ?? null,
      homeFeatured: false,
    };
  });
}

describe("가볼만한 곳 상세 SEO 타이틀·메타설명 (실제 명소 데이터)", () => {
  const places = loadCatalogActivityPlaces();
  function findPlace(slug: string) {
    const found = places.find((item) => item.slug === slug);
    if (found === undefined) throw new Error(`카탈로그에 ${slug}가 없습니다.`);
    return found;
  }

  it("고노출 명소의 타이틀과 설명에 데이터에 실제로 있는 핵심 사실(요금·무료·시간·주차·출입 제한)을 담는다", () => {
    const gwongeumseong = findPlace("gwongeumseong");
    expect(buildPlaceSeoTitle(gwongeumseong)).toBe("권금성 케이블카 요금 16,000원 · 운행시간·주차·위치 안내");
    expect(buildPlaceSeoDescription(gwongeumseong)).toContain("케이블카 왕복 대인 16,000원 · 소인 12,000원");
    expect(buildPlaceSeoDescription(gwongeumseong)).toContain("설악산 소공원 유료 주차장 이용");

    const cheoksan = findPlace("cheoksan-oncheonjang");
    expect(buildPlaceSeoTitle(cheoksan)).toBe("척산온천장 요금 10,000원 · 매일 06:00~20:00 안내");
    expect(buildPlaceSeoDescription(cheoksan)).toContain("온천욕 개인 10,000원 · 소인 7,000원");
    expect(buildPlaceSeoDescription(cheoksan)).toContain("매일 06:00~20:00");
    expect(buildPlaceSeoDescription(cheoksan)).toContain("연중무휴");

    const sokchoEye = findPlace("sokcho-eye");
    expect(buildPlaceSeoTitle(sokchoEye)).toBe("속초아이 대관람차 요금 12,000원 · 운영시간·예약·주차 안내");
    expect(buildPlaceSeoDescription(sokchoEye)).toContain("대인 12,000원 · 소인 6,000원");
    expect(buildPlaceSeoDescription(sokchoEye)).toContain("일~금 10:00~20:00, 토 10:00~21:00");

    const waterpia = findPlace("seorak-waterpia");
    expect(buildPlaceSeoTitle(waterpia)).toBe("설악워터피아 시즌별 요금·운영시간·무료주차·위치 안내");
    expect(buildPlaceSeoDescription(waterpia)).toContain("무료 주차");
    expect(buildPlaceSeoDescription(waterpia)).toContain("시즌별 요금");
    expect(buildPlaceSeoDescription(waterpia)).not.toContain("2026.10.12");

    const biryong = findPlace("biryong-falls");
    expect(buildPlaceSeoTitle(biryong)).toBe("비룡폭포 입장 무료 · 입산시간·주차·위치 안내");
    expect(buildPlaceSeoDescription(biryong)).toContain("입장 무료");
    expect(buildPlaceSeoDescription(biryong)).toContain("입산 가능 시간 동절기 04:00~12:00 · 하절기 03:00~14:00");

    const dalmabong = findPlace("dalmabong-peak");
    expect(buildPlaceSeoTitle(dalmabong)).toBe("달마봉 출입 제한·개방·위치 안내");
    expect(buildPlaceSeoDescription(dalmabong)).toContain("평소 일반인 출입 제한(행사 때만 임시 개방)");

    const teddy = findPlace("teddy-bear-farm");
    expect(buildPlaceSeoTitle(teddy)).toBe("테디베어팜 요금 8,000원 · 운영시간·무료주차·위치 안내");
    expect(buildPlaceSeoDescription(teddy)).toContain("금~일요일 10:00~17:00");
    expect(buildPlaceSeoDescription(teddy)).toContain("무료 주차");

    const naksansa = findPlace("naksansa");
    expect(buildPlaceSeoTitle(naksansa)).toBe("양양 낙산사 입장 무료 · 운영시간·주차·위치 안내");
    expect(buildPlaceSeoDescription(naksansa)).toContain("입장 무료");
    expect(buildPlaceSeoDescription(naksansa)).toContain("하절기 06:00~18:00, 동절기 06:00~17:00");
  });

  it("전체 명소 카탈로그(129곳)의 타이틀과 설명이 권장 길이 안에 들고 깨진 문장이나 숫자 잘림이 없다", () => {
    for (const place of places) {
      const fullTitle = `${buildPlaceSeoTitle(place)} | ${SITE_NAME}`;
      const description = buildPlaceSeoDescription(place);

      expect(fullTitle.length, `${place.slug} title: ${fullTitle}`).toBeLessThanOrEqual(45);
      expect(description.length, `${place.slug} description: ${description}`).toBeLessThanOrEqual(140);
      expect(description, `${place.slug} double period`).not.toContain("..");
      expect(description, `${place.slug} split thousand comma`).not.toMatch(/\d,\s+000/);
      expect(fullTitle, `${place.slug} double period`).not.toContain("..");
    }
  });
});
