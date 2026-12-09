import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BlogPostBody } from "@/features/blog/components/blog-post-body";
import { buildBlogLinkCategories } from "@/features/blog/model/link-categories";
import { classifyBlogLink, parseBlogMarkdown } from "@/features/blog/model/markdown";
import { collectBlogPosts, parseBlogPostFile, type BlogPost } from "@/features/blog/model/post";
import { blogIndexNowPaths, buildBlogPostingStructuredData, buildBlogPostMetadata, buildBlogRssItems } from "@/features/blog/seo";
import { buildEventsRssXml } from "@/features/events/rss";
import { buildIndexNowPayload } from "@/lib/seo/indexnow";
import type { Place } from "@/features/places/model/place";
import { makeEvent } from "@/tests/unit/support/event-builder";

const SITE_URL = "https://sokchomoa.com";

function postFile({ frontmatter = {}, body = "본문 문단이에요." }: { frontmatter?: Record<string, string | string[] | null>; body?: string } = {}) {
  const fields: Record<string, string | string[] | null> = {
    title: "속초 겨울 가볼만한곳 7곳",
    slug: "sokcho-winter-places",
    description: "속초 겨울 가볼만한곳을 정리했어요.",
    publishedAt: "2026-12-15",
    summary: ["실내는 워터피아", "바다는 영금정"],
    ...frontmatter,
  };
  const lines = Object.entries(fields).flatMap(([key, value]) => {
    if (value === null) return [];
    return Array.isArray(value) ? [`${key}:`, ...value.map((item) => `  - ${item}`)] : [`${key}: ${value}`];
  });
  return ["---", ...lines, "---", "", body].join("\n");
}

function parsePost(options?: Parameters<typeof postFile>[0]): BlogPost {
  return parseBlogPostFile(postFile(options), "post.md");
}

describe("블로그 글 frontmatter", () => {
  it("주소는 파일 이름이 아니라 frontmatter의 slug에서 읽고, 고친 날이 없으면 발행일을 쓴다", () => {
    const post = parseBlogPostFile(postFile(), "아무-이름.md");
    expect(post.slug).toBe("sokcho-winter-places");
    expect(post.publishedOn).toBe("2026-12-15");
    expect(post.updatedOn).toBe("2026-12-15");
    expect(post.summary).toEqual(["실내는 워터피아", "바다는 영금정"]);
    expect(post.image).toBeNull();
  });

  it("따옴표로 감싼 값과 콜론이 든 값을 그대로 읽는다", () => {
    const post = parsePost({ frontmatter: { title: "\"속초 여행: 겨울 편\"", description: "시간: 10:00부터" } });
    expect(post.title).toBe("속초 여행: 겨울 편");
    expect(post.description).toBe("시간: 10:00부터");
  });

  it.each([
    ["빈 slug", { slug: "" }],
    ["한글 slug", { slug: "속초-겨울-가볼만한곳" }],
    ["대문자 slug", { slug: "Sokcho-Winter" }],
    ["공백·밑줄이 든 slug", { slug: "sokcho_winter places" }],
    ["slug 없음", { slug: null }],
    ["모르는 칸(오타)", { sumary: ["오타"] }],
    ["없는 날짜", { publishedAt: "2026-02-30" }],
    ["발행일보다 앞선 수정일", { updatedAt: "2026-12-01" }],
    ["대체 글 없는 이미지", { image: "/blog/winter.jpg" }],
    ["http 이미지", { image: "http://example.com/a.jpg", imageAlt: "그림" }],
    ["빈 요약", { summary: [] }],
  ])("%s이면 빌드를 멈추는 오류를 던진다", (_, frontmatter) => {
    expect(() => parsePost({ frontmatter })).toThrow("post.md");
  });

  it("frontmatter가 없거나 본문이 비면 오류를 던진다", () => {
    expect(() => parseBlogPostFile("본문만 있어요.", "post.md")).toThrow("frontmatter");
    expect(() => parsePost({ body: "" })).toThrow("본문");
  });

  it("slug가 겹치면 오류를 던지고, 아니면 발행일 최신순으로 둔다", () => {
    const older = parsePost({ frontmatter: { slug: "older", publishedAt: "2026-12-01" } });
    const newer = parsePost({ frontmatter: { slug: "newer", publishedAt: "2026-12-20" } });
    expect(collectBlogPosts([older, newer]).map((post) => post.slug)).toEqual(["newer", "older"]);
    expect(() => collectBlogPosts([older, parsePost({ frontmatter: { slug: "older" } })])).toThrow("older");
  });
});

describe("블로그 본문 마크다운", () => {
  it("소제목·문단·목록·굵게·링크를 블록으로 나눈다", () => {
    const blocks = parseBlogMarkdown([
      "첫 줄과",
      "이어진 줄은 한 문단이에요.",
      "",
      "## 고르는 기준",
      "- 실내인지",
      "- **주차**가 편한지",
      "",
      "### 설악워터피아",
      "1. [설악워터피아](/places/seorak-waterpia)에 가요.",
    ].join("\n"));
    expect(blocks).toEqual([
      { type: "paragraph", inlines: [{ type: "text", text: "첫 줄과 이어진 줄은 한 문단이에요." }] },
      { type: "heading", level: 2, inlines: [{ type: "text", text: "고르는 기준" }] },
      { type: "list", ordered: false, items: [
        [{ type: "text", text: "실내인지" }],
        [{ type: "strong", text: "주차" }, { type: "text", text: "가 편한지" }],
      ] },
      { type: "heading", level: 3, inlines: [{ type: "text", text: "설악워터피아" }] },
      { type: "list", ordered: true, items: [
        [{ type: "link", text: "설악워터피아", href: "/places/seorak-waterpia" }, { type: "text", text: "에 가요." }],
      ] },
    ]);
  });

  it.each([
    ["# 제목", "##"],
    ["#### 작은 제목", "##"],
    ["![사진](/a.jpg)", "이미지"],
    ["<script>alert(1)</script>", "HTML"],
    ["| 표 | 칸 |", "표"],
    ["[링크](javascript:alert(1))", "링크"],
    ["[링크](//evil.example)", "링크"],
  ])("지원하지 않는 문법 %s는 오류를 던진다", (line, message) => {
    expect(() => parseBlogMarkdown(line)).toThrow(message);
  });

  it("행사·장소 상세 링크만 slug를 꺼내고, 목록 주소와 바깥 주소는 따로 나눈다", () => {
    expect(classifyBlogLink("/events/demo-festival")).toEqual({ kind: "event", slug: "demo-festival", href: "/events/demo-festival" });
    expect(classifyBlogLink("/places/seorak-waterpia#map")).toEqual({ kind: "place", slug: "seorak-waterpia", href: "/places/seorak-waterpia#map" });
    expect(classifyBlogLink("/places/category/water").kind).toBe("internal");
    expect(classifyBlogLink("/places").kind).toBe("internal");
    expect(classifyBlogLink("https://www.sokcho.go.kr").kind).toBe("external");
  });
});

function makePlace(overrides: Partial<Place>): Place {
  return {
    id: "20000000-0000-4000-8000-000000000001", slug: "sample-place", name: "샘플", category: "전시관", summary: null,
    address: null, latitude: 38.2, longitude: 128.59, imageUrl: null, imageCredit: null, imageSourceUrl: null, imageAlt: null,
    officialUrl: null, mapUrl: null, isPublished: true, activityCategory: "exhibition", tags: [], description: null,
    hoursSummary: null, closedSummary: null, priceSummary: null, phone: null, parkingSummary: null, cautions: [],
    bookingUrl: null, operationStatus: "open", statusNote: null, statusNoteUntil: null, verifiedOn: null,
    ...overrides,
  };
}

// 본문 링크의 GA 분야 표. 공개 조건은 행사·장소 조회와 model 함수(selectActivityPlaces)를 그대로 쓴다(2026-12-09 리뷰).
describe("블로그 본문 링크의 분야 표", () => {
  const categories = buildBlogLinkCategories(
    [makeEvent({ slug: "dorumuk-festival", category: "festival" })],
    [
      makePlace({ slug: "seorak-waterpia", activityCategory: "water" }),
      makePlace({ slug: "closed-tower", activityCategory: "view", operationStatus: "closed" }),
      makePlace({ slug: "plain-beach", activityCategory: null }),
    ],
  );

  it("공개 행사와 가볼만한 곳의 분야를 담고, 운영을 끝낸 곳과 분류 없는 장소는 뺀다", () => {
    expect(categories.events.get("dorumuk-festival")).toBe("festival");
    expect(categories.places.get("seorak-waterpia")).toBe("water");
    expect(categories.places.has("closed-tower")).toBe(false);
    expect(categories.places.has("plain-beach")).toBe(false);
  });

  it("운영을 끝낸 장소로 가는 링크는 링크 없이 글자로만 보인다", () => {
    const html = renderToStaticMarkup(createElement(BlogPostBody, {
      blocks: parseBlogMarkdown("지금은 [닫은 전망대](/places/closed-tower)가 문을 닫았어요."),
      categories,
    }));
    expect(html).toContain("닫은 전망대");
    expect(html).not.toContain("<a");
  });
});

describe("블로그 SEO", () => {
  const post = parsePost({ frontmatter: { updatedAt: "2026-12-20" } });

  it("글마다 제목·설명·정식 주소를 두고, 대표 이미지가 없으면 사이트 기본 공유 이미지를 쓴다", () => {
    const metadata = buildBlogPostMetadata(post);
    expect(metadata.title).toBe(post.title);
    expect(metadata.description).toBe(post.description);
    expect(metadata.alternates?.canonical).toBe("/blog/sokcho-winter-places");
    expect(metadata.openGraph).toMatchObject({ url: "/blog/sokcho-winter-places", images: [expect.objectContaining({ url: "/opengraph-image" })] });

    const withImage = buildBlogPostMetadata(parsePost({ frontmatter: { image: "/blog/winter.jpg", imageAlt: "겨울 바다" } }));
    expect(withImage.openGraph).toMatchObject({ images: [{ url: "/blog/winter.jpg", alt: "겨울 바다" }] });
  });

  it("BlogPosting 구조화 데이터에 발행·수정일, 이미지, 글쓴이·발행처, 대표 페이지를 담는다", () => {
    expect(buildBlogPostingStructuredData(post, SITE_URL)).toMatchObject({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.description,
      datePublished: "2026-12-15T00:00:00+09:00",
      dateModified: "2026-12-20T00:00:00+09:00",
      image: ["https://sokchomoa.com/opengraph-image"],
      author: { "@type": "Organization", name: "속초모아" },
      publisher: { "@type": "Organization", name: "속초모아", logo: { url: "https://sokchomoa.com/icon.jpeg" } },
      mainEntityOfPage: { "@id": "https://sokchomoa.com/blog/sokcho-winter-places" },
    });
  });

  it("RSS에는 행사와 블로그 글이 발행 시각 최신순으로 섞여 들어간다", () => {
    const xml = buildEventsRssXml(
      [makeEvent({ slug: "festival", title: "축제", publishedAt: "2026-12-16T00:00:00.000Z" })],
      SITE_URL,
      buildBlogRssItems([post, parsePost({ frontmatter: { slug: "old-post", title: "예전 글", publishedAt: "2026-12-01" } })], SITE_URL),
    );
    const links = Array.from(xml.matchAll(/<item>[\s\S]*?<link>(.*?)<\/link>/g), (match) => match[1]);
    expect(links).toEqual([
      "https://sokchomoa.com/events/festival",
      "https://sokchomoa.com/blog/sokcho-winter-places",
      "https://sokchomoa.com/blog/old-post",
    ]);
  });

  it("IndexNow에는 블로그 목록과 글 주소를 운영 주소로 보낸다", () => {
    expect(buildIndexNowPayload(blogIndexNowPaths(["sokcho-winter-places", "old-post"]), SITE_URL).urlList).toEqual([
      "https://sokchomoa.com/blog",
      "https://sokchomoa.com/blog/sokcho-winter-places",
      "https://sokchomoa.com/blog/old-post",
    ]);
  });
});

// 발행 목록(content/blog)과 E2E 확인용 글이 모두 지금 규칙으로 읽히는지. 틀린 글은 빌드 전에 여기서 먼저 걸린다.
describe("저장소의 블로그 글", () => {
  it.each(["content/blog", "tests/e2e/fixtures/blog"])("%s의 글이 모두 규칙에 맞고 slug가 겹치지 않는다", (directory) => {
    const absolute = path.join(process.cwd(), directory);
    const posts = readdirSync(absolute)
      .filter((name) => name.endsWith(".md"))
      .map((name) => parseBlogPostFile(readFileSync(path.join(absolute, name), "utf8"), name));
    expect(() => collectBlogPosts(posts)).not.toThrow();
  });

  it("글쓴이가 복사해 쓰는 템플릿(docs/blog-template.md)도 그대로 읽힌다", () => {
    const template = readFileSync(path.join(process.cwd(), "docs/blog-template.md"), "utf8");
    expect(parseBlogPostFile(template, "blog-template.md").slug).toBe("sokcho-winter-places");
  });
});
