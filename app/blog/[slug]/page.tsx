import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { BackToListLink } from "@/components/ui/back-to-list-link";
import { BlogPostBody } from "@/features/blog/components/blog-post-body";
import { buildBlogLinkCategories } from "@/features/blog/model/link-categories";
import { BLOG_LIST_PATH, formatBlogDate } from "@/features/blog/model/post";
import { getBlogPost, getBlogPosts } from "@/features/blog/posts";
import { buildBlogPostingStructuredData, buildBlogPostMetadata } from "@/features/blog/seo";
import { fetchPublicEvents } from "@/features/events/queries";
import { fetchPublicPlaces } from "@/features/places/queries";
import { getPublicEnv } from "@/lib/env";
import { withEmptyStaticParam } from "@/lib/static-params";

// 글은 저장소의 마크다운 파일이라 배포할 때만 바뀐다. 모든 글을 빌드에서 정적으로 만들고, 목록에 없는 주소는 요청 시 그리지 않고 404로 끝낸다
// (시간 기반 ISR·요청 시 렌더링 없음, 2026-12-09. Vercel 사용량 때문에 PR #8에서 ISR을 없앴다).
export const dynamicParams = false;

export function generateStaticParams() {
  return withEmptyStaticParam(getBlogPosts().map((post) => ({ slug: post.slug })), "slug");
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = getBlogPost((await params).slug);
  if (post === null) return { title: "글을 찾을 수 없습니다" };
  return buildBlogPostMetadata(post);
}

export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  const post = getBlogPost((await params).slug);
  if (post === null) notFound();
  // 본문 링크의 GA 분야. 캐시 tag가 붙는 getAllPublicEvents·getPublicPlaces를 쓰면 행사·장소를 저장할 때 글까지 무효화돼
  // 운영 함수에서 다시 그려진다. 캐시 없는 같은 조회를 빌드 때 불러 글은 다음 배포까지 그대로 둔다(2026-12-09 리뷰).
  const [events, places] = await Promise.all([fetchPublicEvents(), fetchPublicPlaces()]);
  const categories = buildBlogLinkCategories(events, places);

  return (
    // 가볼만한 곳 상세처럼 글을 읽는 화면이라 가운데 한 단(본문 폭 640px)이다.
    <main id="main-content" className="mx-auto w-full max-w-172 px-4 pb-16 pt-6 sm:px-6 lg:pt-8">
      <JsonLd data={buildBlogPostingStructuredData(post, getPublicEnv().NEXT_PUBLIC_SITE_URL)} />
      <div className="-mt-4 mb-3">
        <BackToListLink href={BLOG_LIST_PATH} pendingLabel="블로그 목록 불러오는 중" />
      </div>
      <article>
        <h1 className="text-title-1 text-balance text-content-strong lg:text-title-1-lg">{post.title}</h1>
        <p className="mt-2 flex flex-wrap gap-x-2 text-caption text-content-subtle tabular-nums">
          <time dateTime={post.publishedOn}>{formatBlogDate(post.publishedOn)}</time>
          {post.updatedOn !== post.publishedOn && <span>(<time dateTime={post.updatedOn}>{formatBlogDate(post.updatedOn)}</time> 수정)</span>}
        </p>

        {/* 첫 화면 요약. 검색으로 들어와 37초 머무는 방문자가 결론부터 읽게 제목 바로 아래 둔다(.ai/DESIGN.md 원칙 1). */}
        <section aria-labelledby="blog-summary-title" className="mt-6 rounded-card bg-surface-subtle px-4 py-4 sm:px-5">
          <h2 id="blog-summary-title" className="text-title-3 text-content-strong">한눈에 보기</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-body text-content">
            {post.summary.map((item) => <li key={item} className="text-pretty">{item}</li>)}
          </ul>
        </section>

        <BlogPostBody blocks={post.blocks} categories={categories} />
      </article>

      <div className="mt-12 flex justify-center">
        <BackToListLink href={BLOG_LIST_PATH} pendingLabel="블로그 목록 불러오는 중" appearance="button" />
      </div>
    </main>
  );
}
