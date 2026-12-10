import type { Metadata } from "next";
import { blogDateToIso, blogPostPath, BLOG_LIST_PATH, type BlogPost } from "@/features/blog/model/post";
import type { RssItem } from "@/lib/seo/rss";
import {
  INDEXABLE_ROBOTS,
  SITE_LOGO_PATH,
  SITE_NAME,
  SITE_OPEN_GRAPH_IMAGE_PATH,
  SITE_OPEN_GRAPH_IMAGES,
} from "@/lib/seo/site-identity";
import { absoluteUrl } from "@/lib/url";

/** 글마다 다른 제목·설명·정식 주소·공유 이미지. 대표 이미지가 없으면 사이트 기본 공유 이미지를 쓴다. */
export function buildBlogPostMetadata(post: BlogPost): Metadata {
  const path = blogPostPath(post.slug);
  // openGraph를 새로 정하면 루트 layout의 기본 이미지를 물려받지 못해 직접 넣는다(가볼만한 곳 상세와 같음).
  const images = post.image !== null ? [{ url: post.image.url, alt: post.image.alt }] : SITE_OPEN_GRAPH_IMAGES;
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: path },
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      type: "article",
      locale: "ko_KR",
      url: path,
      siteName: SITE_NAME,
      title: post.title,
      description: post.description,
      publishedTime: blogDateToIso(post.publishedOn),
      modifiedTime: blogDateToIso(post.updatedOn),
      images,
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description, images },
  };
}

/** 글의 BlogPosting 구조화 데이터. 글쓴이와 발행처는 사이트(속초모아)다. 루트 layout의 Organization과 같은 @id를 가리킨다. */
export function buildBlogPostingStructuredData(post: BlogPost, siteUrl: string) {
  const homeUrl = new URL("/", siteUrl).toString();
  const url = absoluteUrl(blogPostPath(post.slug), siteUrl);
  const organization = {
    "@type": "Organization",
    "@id": `${homeUrl}#organization`,
    name: SITE_NAME,
    url: homeUrl,
    logo: { "@type": "ImageObject", url: absoluteUrl(SITE_LOGO_PATH, siteUrl) },
  };
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: blogDateToIso(post.publishedOn),
    dateModified: blogDateToIso(post.updatedOn),
    image: [absoluteUrl(post.image?.url ?? SITE_OPEN_GRAPH_IMAGE_PATH, siteUrl)],
    author: organization,
    publisher: organization,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    inLanguage: "ko-KR",
  };
}

/** RSS(/rss.xml)에 함께 싣는 글. 행사와 같은 피드 하나로 네이버가 새 글을 수집한다. */
export function buildBlogRssItems(posts: readonly BlogPost[], siteUrl: string): RssItem[] {
  return posts.map((post) => ({
    title: post.title,
    link: absoluteUrl(blogPostPath(post.slug), siteUrl),
    description: post.description,
    category: "블로그",
    publishedAt: new Date(blogDateToIso(post.publishedOn)),
  }));
}

/** 글을 발행·수정한 뒤 IndexNow로 알릴 주소: 목록과 그 글들. */
export function blogIndexNowPaths(slugs: readonly string[]) {
  return [BLOG_LIST_PATH, ...slugs.map(blogPostPath)];
}
