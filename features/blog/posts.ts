import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { collectBlogPosts, parseBlogPostFile, type BlogPost } from "@/features/blog/model/post";
import { getPublicEnv } from "@/lib/env";

// 글 원본 폴더. 파일 이름은 주소와 상관없다(주소는 frontmatter의 slug).
const BLOG_CONTENT_DIR = path.join(process.cwd(), "content", "blog");
// E2E·화면 확인용 글. 로컬 주소(localhost·127.0.0.1)로 빌드할 때만 읽어, 운영 목록·사이트맵·RSS에는 나오지 않는다(2026-12-09).
const BLOG_FIXTURE_DIR = path.join(process.cwd(), "tests", "e2e", "fixtures", "blog");
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);

function readPostsIn(directory: string): BlogPost[] {
  let fileNames: string[];
  try {
    fileNames = readdirSync(directory).filter((name) => name.endsWith(".md"));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }
  return fileNames.map((name) => parseBlogPostFile(readFileSync(path.join(directory, name), "utf8"), name));
}

function isLocalSite() {
  return LOCAL_HOSTNAMES.has(new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL).hostname);
}

/**
 * 발행된 글 전체(최신순). 빌드할 때 읽어 정적 페이지로 만든다. 요청 시에는 읽지 않는다.
 * frontmatter·본문 문법이 틀리거나 slug가 겹치면 예외를 던져 빌드가 실패한다.
 */
export const getBlogPosts = cache(function getBlogPosts(): BlogPost[] {
  const fixtures = isLocalSite() ? readPostsIn(BLOG_FIXTURE_DIR) : [];
  return collectBlogPosts([...readPostsIn(BLOG_CONTENT_DIR), ...fixtures]);
});

export function getBlogPost(slug: string) {
  return getBlogPosts().find((post) => post.slug === slug) ?? null;
}
