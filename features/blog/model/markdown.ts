import { slugPattern } from "@/lib/slug";

// 블로그 본문에 쓰는 마크다운의 작은 부분집합(2026-12-09). 글은 저장소의 .md 파일이고 오너가 PR에서 검수한다.
// 마크다운 라이브러리를 새로 넣지 않고 필요한 문법만 직접 읽는다. 결과를 HTML 문자열이 아니라 블록 목록으로 돌려줘서
// 화면이 React 요소로 그린다(dangerouslySetInnerHTML 없음). 그래서 본문 안의 행사·장소 링크에 GA 속성을 붙일 수 있다.
// 지원하지 않는 문법(# 제목, 이미지, HTML 태그, 표)은 조용히 글자로 보이지 않게 빌드에서 실패시킨다. 문법 목록은 docs/blog-writing.md.

export type BlogInline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "link"; text: string; href: string };

export type BlogBlock =
  | { type: "heading"; level: 2 | 3; inlines: BlogInline[] }
  | { type: "paragraph"; inlines: BlogInline[] }
  | { type: "list"; ordered: boolean; items: BlogInline[][] };

/** 본문 링크가 가리키는 곳. 행사·장소 상세는 GA select_content를 붙이려고 slug를 따로 꺼낸다. */
export type BlogLinkTarget =
  | { kind: "event"; slug: string; href: string }
  | { kind: "place"; slug: string; href: string }
  | { kind: "internal"; href: string }
  | { kind: "external"; href: string };

const HEADING_PATTERN = /^(#{1,6})\s+(.*)$/;
const UNORDERED_ITEM_PATTERN = /^[-*]\s+(.*)$/;
const ORDERED_ITEM_PATTERN = /^\d+\.\s+(.*)$/;
const INLINE_PATTERN = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
// 행사 상세 /events/<slug>, 가볼만한 곳 상세 /places/<slug>. /places/category/… 같은 목록 주소는 상세가 아니다.
const EVENT_DETAIL_PATTERN = /^\/events\/([^/?#]+)\/?(?:[?#].*)?$/;
const PLACE_DETAIL_PATTERN = /^\/places\/([^/?#]+)\/?(?:[?#].*)?$/;

export class BlogMarkdownError extends Error {}

/** 본문 마크다운을 블록 목록으로. 지원하지 않는 문법이면 몇째 줄인지와 함께 BlogMarkdownError를 던진다. */
export function parseBlogMarkdown(source: string): BlogBlock[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: BlogBlock[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  function flush(lineNumber: number) {
    if (paragraph.length > 0) blocks.push({ type: "paragraph", inlines: parseInlines(paragraph.join(" "), lineNumber) });
    if (list !== null) blocks.push({ type: "list", ordered: list.ordered, items: list.items.map((item) => parseInlines(item, lineNumber)) });
    paragraph = [];
    list = null;
  }

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const line = rawLine.trim();
    if (line === "") {
      flush(lineNumber);
      return;
    }
    assertSupportedLine(line, lineNumber);

    const heading = HEADING_PATTERN.exec(line);
    if (heading !== null) {
      const level = heading[1].length;
      // 글의 h1은 frontmatter의 title 하나뿐이다. 소제목은 ##·### 두 단계만 쓴다.
      if (level !== 2 && level !== 3) {
        throw new BlogMarkdownError(`${lineNumber}번째 줄: 소제목은 ## 또는 ###만 쓸 수 있어요. 글 제목은 frontmatter의 title에 적어요.`);
      }
      flush(lineNumber);
      blocks.push({ type: "heading", level, inlines: parseInlines(heading[2], lineNumber) });
      return;
    }

    const unordered = UNORDERED_ITEM_PATTERN.exec(line);
    const ordered = ORDERED_ITEM_PATTERN.exec(line);
    const item = unordered ?? ordered;
    if (item !== null) {
      const isOrdered = ordered !== null;
      if (paragraph.length > 0 || (list !== null && list.ordered !== isOrdered)) flush(lineNumber);
      if (list === null) list = { ordered: isOrdered, items: [] };
      list.items.push(item[1]);
      return;
    }

    if (list !== null) flush(lineNumber);
    paragraph.push(line);
  });
  flush(lines.length);
  return blocks;
}

function assertSupportedLine(line: string, lineNumber: number) {
  if (line.startsWith("![")) throw new BlogMarkdownError(`${lineNumber}번째 줄: 본문 이미지는 아직 지원하지 않아요. 대표 이미지는 frontmatter의 image에 적어요.`);
  if (line.startsWith("<")) throw new BlogMarkdownError(`${lineNumber}번째 줄: HTML 태그는 쓸 수 없어요.`);
  if (line.startsWith("|")) throw new BlogMarkdownError(`${lineNumber}번째 줄: 표는 아직 지원하지 않아요. 목록(- )으로 적어요.`);
  if (line.startsWith(">")) throw new BlogMarkdownError(`${lineNumber}번째 줄: 인용(>)은 아직 지원하지 않아요.`);
  if (line.startsWith("```")) throw new BlogMarkdownError(`${lineNumber}번째 줄: 코드 블록은 쓸 수 없어요.`);
}

function parseInlines(text: string, lineNumber: number): BlogInline[] {
  const inlines: BlogInline[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    if (match.index > lastIndex) inlines.push({ type: "text", text: text.slice(lastIndex, match.index) });
    if (match[1] !== undefined) {
      inlines.push({ type: "strong", text: match[1] });
    } else {
      const href = match[3];
      if (!isAllowedHref(href)) {
        throw new BlogMarkdownError(`${lineNumber}번째 줄 링크 "${href}": 사이트 안 주소(/로 시작)나 http·https 주소만 쓸 수 있어요.`);
      }
      inlines.push({ type: "link", text: match[2], href });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) inlines.push({ type: "text", text: text.slice(lastIndex) });
  return inlines;
}

function isAllowedHref(href: string) {
  if (href.startsWith("/")) return !href.startsWith("//");
  try {
    const protocol = new URL(href).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** 본문 링크의 종류. 행사·장소 상세 주소면 slug를 꺼내 GA select_content에 쓴다. */
export function classifyBlogLink(href: string): BlogLinkTarget {
  if (!href.startsWith("/")) return { kind: "external", href };
  const event = EVENT_DETAIL_PATTERN.exec(href);
  if (event !== null && slugPattern.test(event[1])) return { kind: "event", slug: event[1], href };
  const place = PLACE_DETAIL_PATTERN.exec(href);
  if (place !== null && slugPattern.test(place[1]) && place[1] !== "category") return { kind: "place", slug: place[1], href };
  return { kind: "internal", href };
}
