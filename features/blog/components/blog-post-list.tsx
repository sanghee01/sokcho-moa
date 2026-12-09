import { listRowLinkClassName } from "@/components/ui/list-row-styles";
import { TransitionLink } from "@/components/ui/transition-link";
import { blogPostPath, formatBlogDate, type BlogPost } from "@/features/blog/model/post";

/** 블로그 목록(.ai/DESIGN.md 블로그). 공지 목록처럼 줄 전체가 링크이고, 날짜 · 제목 · 설명 두 줄만 둔다. */
export function BlogPostList({ posts }: { posts: readonly Pick<BlogPost, "slug" | "title" | "description" | "publishedOn">[] }) {
  if (posts.length === 0) {
    return <p className="mt-8 text-body text-content-muted">아직 올라온 글이 없어요.</p>;
  }
  return (
    <ul className="border-t border-line">
      {posts.map((post) => (
        <li key={post.slug} className="border-b border-line">
          <TransitionLink href={blogPostPath(post.slug)} showPendingIndicator={false} className={`${listRowLinkClassName} min-h-11 py-5`}>
            <span className="min-w-0 flex-1">
              <time dateTime={post.publishedOn} className="text-caption text-content-subtle tabular-nums">{formatBlogDate(post.publishedOn)}</time>
              <span className="mt-1 block text-title-3 text-balance text-content-strong">{post.title}</span>
              <span className="mt-1 line-clamp-2 block text-label font-normal text-content-muted">{post.description}</span>
            </span>
          </TransitionLink>
        </li>
      ))}
    </ul>
  );
}
