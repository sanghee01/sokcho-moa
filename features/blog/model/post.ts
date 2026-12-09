import { z } from "zod";
import { BlogMarkdownError, parseBlogMarkdown, type BlogBlock } from "@/features/blog/model/markdown";
import { slugSchema } from "@/lib/slug";

// 블로그 글 한 편(2026-12-09). 원본은 content/blog/*.md이고, 머지해 배포하면 발행된다. 규칙 문서는 docs/blog-writing.md.

export const BLOG_LIST_PATH = "/blog";

export function blogPostPath(slug: string) {
  return `${BLOG_LIST_PATH}/${slug}`;
}

export interface BlogPostImage {
  url: string;
  alt: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  /** YYYY-MM-DD(한국 날짜). 시각이 필요한 곳은 blogDateToIso로 바꾼다. */
  publishedOn: string;
  /** 고친 날. 적지 않으면 publishedOn과 같다. */
  updatedOn: string;
  image: BlogPostImage | null;
  /** 첫 화면 요약(한눈에 보기) 항목 */
  summary: string[];
  blocks: BlogBlock[];
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const dateSchema = z.string()
  .regex(DATE_PATTERN, "YYYY-MM-DD 형식으로 적어요.")
  .refine(isCalendarDate, "없는 날짜예요.");

// 2026-02-30처럼 형식만 맞는 날짜를 거른다. Date는 넘치는 날을 다음 달로 넘기므로, 되돌린 값이 같은지 본다.
function isCalendarDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// 대표 이미지는 우리 사이트에 올린 파일(/로 시작) 또는 https 주소만 받는다.
const imageUrlSchema = z.string().refine(
  (value) => (value.startsWith("/") && !value.startsWith("//")) || value.startsWith("https://"),
  "/로 시작하는 사이트 안 주소나 https 주소를 적어요.",
);

// 오타로 모르는 칸을 적으면 조용히 무시하지 않고 빌드에서 알린다(strict).
const frontmatterSchema = z.strictObject({
  title: z.string().trim().min(1, "제목이 비어 있어요.").max(100),
  slug: slugSchema,
  description: z.string().trim().min(1, "설명이 비어 있어요.").max(200),
  publishedAt: dateSchema,
  updatedAt: dateSchema.optional(),
  image: imageUrlSchema.optional(),
  imageAlt: z.string().trim().min(1).optional(),
  summary: z.array(z.string().trim().min(1)).min(1, "첫 화면 요약을 한 줄 이상 적어요.").max(5),
})
  .refine((value) => value.updatedAt === undefined || value.updatedAt >= value.publishedAt, { message: "updatedAt은 publishedAt보다 앞설 수 없어요.", path: ["updatedAt"] })
  .refine((value) => value.image === undefined || value.imageAlt !== undefined, { message: "image를 적으면 imageAlt(대체 글)도 적어요.", path: ["imageAlt"] });

export class BlogPostError extends Error {}

/** YYYY-MM-DD(한국 날짜)를 그날 0시 KST의 ISO 문자열로. JSON-LD datePublished·RSS pubDate가 쓴다. */
export function blogDateToIso(date: string) {
  return `${date}T00:00:00+09:00`;
}

/** 화면에 보이는 날짜 "2026.12.15". 문자열만 바꿔 서버·브라우저 시간대와 상관없다. */
export function formatBlogDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}.${month}.${day}`;
}

/**
 * .md 파일 하나를 글로 읽는다. fileName은 오류 메시지에만 쓴다.
 * 주소(slug)는 파일 이름이 아니라 frontmatter의 slug에서 읽는다. 제목을 고쳐도 주소가 바뀌지 않게 하기 위해서다.
 */
export function parseBlogPostFile(source: string, fileName: string): BlogPost {
  const { data, body } = splitFrontmatter(source, fileName);
  const parsed = frontmatterSchema.safeParse(data);
  if (!parsed.success) {
    throw new BlogPostError(`${fileName}: frontmatter가 올바르지 않아요.\n${z.prettifyError(parsed.error)}`);
  }
  let blocks: BlogBlock[];
  try {
    blocks = parseBlogMarkdown(body);
  } catch (error) {
    if (error instanceof BlogMarkdownError) throw new BlogPostError(`${fileName}: ${error.message}`);
    throw error;
  }
  if (blocks.length === 0) throw new BlogPostError(`${fileName}: 본문이 비어 있어요.`);
  const frontmatter = parsed.data;
  return {
    slug: frontmatter.slug,
    title: frontmatter.title,
    description: frontmatter.description,
    publishedOn: frontmatter.publishedAt,
    updatedOn: frontmatter.updatedAt ?? frontmatter.publishedAt,
    image: frontmatter.image !== undefined && frontmatter.imageAlt !== undefined ? { url: frontmatter.image, alt: frontmatter.imageAlt } : null,
    summary: frontmatter.summary,
    blocks,
  };
}

/** 글 목록을 최신순으로. slug가 겹치면 두 글이 한 주소를 다투므로 빌드에서 실패시킨다. */
export function collectBlogPosts(posts: readonly BlogPost[]): BlogPost[] {
  const seen = new Set<string>();
  for (const post of posts) {
    if (seen.has(post.slug)) throw new BlogPostError(`slug "${post.slug}"를 쓰는 글이 둘 이상이에요. 글마다 다른 slug를 적어요.`);
    seen.add(post.slug);
  }
  return [...posts].sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || a.slug.localeCompare(b.slug));
}

/**
 * frontmatter(맨 위 --- 사이)를 읽는다. YAML 전체가 아니라 이 글에 쓰는 형태만 받는다:
 * `key: 값`(앞뒤 큰따옴표·작은따옴표는 벗김)과, 값 없이 `key:` 다음 줄부터 `  - 항목`으로 적는 목록.
 */
function splitFrontmatter(source: string, fileName: string) {
  const lines = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  if (lines[0]?.trim() !== "---") throw new BlogPostError(`${fileName}: 맨 첫 줄이 ---로 시작하는 frontmatter가 없어요.`);
  const end = lines.indexOf("---", 1);
  if (end === -1) throw new BlogPostError(`${fileName}: frontmatter를 닫는 --- 줄이 없어요.`);

  const data: Record<string, string | string[]> = {};
  let listKey: string | null = null;
  for (const [offset, rawLine] of lines.slice(1, end).entries()) {
    const lineNumber = offset + 2;
    if (rawLine.trim() === "" || rawLine.trimStart().startsWith("#")) continue;
    const item = /^\s+-\s+(.*)$/.exec(rawLine);
    if (item !== null) {
      const list = listKey === null ? undefined : data[listKey];
      if (!Array.isArray(list)) throw new BlogPostError(`${fileName} ${lineNumber}번째 줄: 목록 항목(- ) 앞에 "key:" 줄이 있어야 해요.`);
      list.push(unquote(item[1]));
      continue;
    }
    const field = /^([A-Za-z][A-Za-z0-9]*):\s*(.*)$/.exec(rawLine);
    if (field === null) throw new BlogPostError(`${fileName} ${lineNumber}번째 줄: "key: 값" 형식이 아니에요.`);
    const [, key, value] = field;
    if (key in data) throw new BlogPostError(`${fileName} ${lineNumber}번째 줄: ${key}를 두 번 적었어요.`);
    if (value.trim() === "") {
      data[key] = [];
      listKey = key;
    } else {
      data[key] = unquote(value);
      listKey = null;
    }
  }
  return { data, body: lines.slice(end + 1).join("\n") };
}

function unquote(value: string) {
  const trimmed = value.trim();
  const quote = trimmed[0];
  if ((quote === "\"" || quote === "'") && trimmed.length >= 2 && trimmed.endsWith(quote)) return trimmed.slice(1, -1);
  return trimmed;
}
