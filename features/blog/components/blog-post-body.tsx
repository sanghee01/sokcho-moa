import { Fragment } from "react";
import { TransitionLink } from "@/components/ui/transition-link";
import { classifyBlogLink, type BlogBlock, type BlogInline } from "@/features/blog/model/markdown";
import { analyticsData } from "@/lib/analytics/events";

/** 본문 링크가 가리키는 행사·장소의 분야. GA select_content의 event_category·place_category에 그대로 쓴다. */
export interface BlogLinkCategories {
  events: ReadonlyMap<string, string>;
  places: ReadonlyMap<string, string>;
}

// 문단 안의 글자 링크. 줄 사이에 놓이는 링크라 44px 높이를 주지 않는다(WCAG 2.5.8 문장 안 링크 예외). 밑줄로 링크임을 알린다.
const inlineLinkClassName = "font-medium text-primary-text underline decoration-line-strong underline-offset-4 hover:decoration-primary";
const headingClassNames = {
  2: "mt-10 text-title-2 text-content-strong",
  3: "mt-6 text-title-3 text-content-strong",
} as const;

/**
 * 블로그 본문(.ai/DESIGN.md 블로그). 마크다운을 읽은 블록 목록을 React 요소로 그린다.
 * 행사·장소 상세로 가는 링크는 목록에서 고를 때와 같은 GA select_content(content_source = blog_post)를 보낸다(2026-12-09).
 */
export function BlogPostBody({ blocks, categories }: { blocks: readonly BlogBlock[]; categories: BlogLinkCategories }) {
  return (
    <div className="text-body text-content">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const Heading = block.level === 2 ? "h2" : "h3";
          return <Heading key={index} className={headingClassNames[block.level]}><Inlines inlines={block.inlines} categories={categories} /></Heading>;
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={index} className={`mt-4 space-y-2 pl-6 ${block.ordered ? "list-decimal" : "list-disc"}`}>
              {block.items.map((item, itemIndex) => <li key={itemIndex} className="text-pretty"><Inlines inlines={item} categories={categories} /></li>)}
            </List>
          );
        }
        return <p key={index} className="mt-4 text-pretty"><Inlines inlines={block.inlines} categories={categories} /></p>;
      })}
    </div>
  );
}

function Inlines({ inlines, categories }: { inlines: readonly BlogInline[]; categories: BlogLinkCategories }) {
  return inlines.map((inline, index) => {
    if (inline.type === "text") return <Fragment key={index}>{inline.text}</Fragment>;
    if (inline.type === "strong") return <strong key={index} className="font-semibold text-content-strong">{inline.text}</strong>;
    return <BlogLink key={index} href={inline.href} text={inline.text} categories={categories} />;
  });
}

function BlogLink({ href, text, categories }: { href: string; text: string; categories: BlogLinkCategories }) {
  const target = classifyBlogLink(href);
  if (target.kind === "external") {
    return <a href={target.href} target="_blank" rel="noopener noreferrer" className={inlineLinkClassName}>{text}</a>;
  }
  if (target.kind === "internal") {
    return <TransitionLink href={target.href} showPendingIndicator={false} className={inlineLinkClassName}>{text}</TransitionLink>;
  }
  const category = target.kind === "event" ? categories.events.get(target.slug) : categories.places.get(target.slug);
  // 글을 쓴 뒤 행사가 내려가거나 장소 slug가 바뀌면 404로 보내지 않고 글자로만 남긴다. 빌드 로그로 알린다.
  if (category === undefined) {
    console.warn(`블로그 링크 ${href}: 공개된 ${target.kind === "event" ? "행사" : "가볼만한 곳"}가 아니라 글자로만 보입니다.`);
    return <>{text}</>;
  }
  const analytics = target.kind === "event"
    ? analyticsData("select_content", { content_type: "event", content_id: target.slug, content_source: "blog_post", event_category: category })
    : analyticsData("select_content", { content_type: "place", content_id: target.slug, content_source: "blog_post", place_category: category });
  return <TransitionLink href={target.href} showPendingIndicator={false} className={inlineLinkClassName} {...analytics}>{text}</TransitionLink>;
}
