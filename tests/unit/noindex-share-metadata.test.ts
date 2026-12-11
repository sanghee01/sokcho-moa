import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/events/queries", () => ({ getAllPublicEvents: vi.fn(async () => []) }));
vi.mock("@/features/places/queries", () => ({ getPublicPlaces: vi.fn(async () => []) }));
vi.mock("@/features/notices/queries", () => ({ getPublicNotices: vi.fn(async () => []) }));

import { metadata as mapMetadata } from "@/app/map/page";
import { metadata as noticesMetadata } from "@/app/notices/page";
import { metadata as searchMetadata } from "@/app/search/page";
import { metadata as adminMetadata } from "@/app/admin/layout";
import {
  contactPageMetadata,
  feedbackPageMetadata,
  privacyPageMetadata,
  reportPageMetadata,
} from "@/lib/seo/utility-page-metadata";

// 검색에 올리지 않는 페이지도 링크로 공유된다. 루트 layout의 홈 공유 정보를 물려받으면 미리보기가 홈으로 보인다(2026-12-11 PR #15 리뷰).
describe("noindex 페이지의 공유 정보", () => {
  it.each([
    ["/search", searchMetadata, "검색 | 속초모아"],
    ["/map", mapMetadata, "지도 | 속초모아"],
    ["/notices", noticesMetadata, "공지사항 | 속초모아"],
    ["/contact", contactPageMetadata, "문의 | 속초모아"],
    ["/report", reportPageMetadata, "제보하기 | 속초모아"],
    ["/privacy", privacyPageMetadata, "개인정보 처리방침 | 속초모아"],
    ["/feedback", feedbackPageMetadata, "의견 보내기 | 속초모아"],
  ])("%s는 공유 주소·제목·설명이 자기 페이지를 가리킨다", (path, metadata, title) => {
    expect(metadata.openGraph).toMatchObject({ url: path, title, description: metadata.description });
    expect(metadata.twitter).toMatchObject({ title, description: metadata.description });
  });
});

// 관리자 주소는 robots.txt로 크롤을 막아도 바깥 링크로 주소만 색인될 수 있다. 홈 canonical·공유 정보도 물려받지 않는다(2026-12-11 PR #15 리뷰).
describe("관리자 페이지 metadata", () => {
  it("검색에 올리지 않고 링크도 따라가지 않으며, 홈 canonical과 공유 정보를 지운다", () => {
    expect(adminMetadata.robots).toEqual({ index: false, follow: false });
    expect(adminMetadata.alternates).toEqual({ canonical: null });
    expect(adminMetadata.openGraph).toBeNull();
    expect(adminMetadata.twitter).toBeNull();
  });
});
