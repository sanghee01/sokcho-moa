import type { Metadata } from "next";
import { BlogPostList } from "@/features/blog/components/blog-post-list";
import { BLOG_LIST_PATH } from "@/features/blog/model/post";
import { getBlogPosts } from "@/features/blog/posts";
import { INDEXABLE_ROBOTS, NOINDEX_FOLLOW_ROBOTS, SITE_NAME, SITE_OPEN_GRAPH_IMAGES } from "@/lib/seo/site-identity";

const BLOG_TITLE = "속초 여행 블로그";
const BLOG_DESCRIPTION = `${SITE_NAME}가 속초·고성·양양 여행에 필요한 정보를 주제별로 정리한 글입니다.`;

export function generateMetadata(): Metadata {
  const hasPosts = getBlogPosts().length > 0;
  return {
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    alternates: { canonical: BLOG_LIST_PATH },
    // 글이 없으면 빈 목록이라 검색 결과에 올리지 않는다(가볼만한 곳 목록과 같음).
    robots: hasPosts ? INDEXABLE_ROBOTS : NOINDEX_FOLLOW_ROBOTS,
    openGraph: { type: "website", locale: "ko_KR", url: BLOG_LIST_PATH, siteName: SITE_NAME, title: BLOG_TITLE, description: BLOG_DESCRIPTION, images: SITE_OPEN_GRAPH_IMAGES },
  };
}

// 글은 저장소의 마크다운 파일이라 배포할 때만 바뀐다. 빌드에서 한 번 만드는 정적 페이지다(시간 기반 ISR 없음, 2026-12-09).
export default function BlogPage() {
  const posts = getBlogPosts().map(({ slug, title, description, publishedOn }) => ({ slug, title, description, publishedOn }));
  return (
    // 공지 목록과 같은 폭. 분류 칩이 없는 목록이라 위치를 알리는 제목을 화면에 둔다.
    <main id="main-content" className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 lg:pt-12">
      <h1 className="mb-6 text-title-1 text-content-strong lg:text-title-1-lg">블로그</h1>
      <BlogPostList posts={posts} />
    </main>
  );
}
