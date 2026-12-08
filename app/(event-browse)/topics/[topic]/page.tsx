import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventBrowsePage } from "@/features/events/components/browse/event-browse-page";
import {
  eventTopics,
  findEventTopicBySlug,
} from "@/features/events/model/topics";
import {
  INDEXABLE_ROBOTS,
  SITE_NAME,
  SITE_OPEN_GRAPH_IMAGE_PATH,
  SITE_OPEN_GRAPH_IMAGES,
} from "@/lib/seo/site-identity";

// 목록에 없는 주제는 404로 끝낸다. 6개 대표 주제만 정적으로 생성하고 관리자 저장 시 온디맨드로 갱신한다(2026-12-08).
export const dynamicParams = false;

export function generateStaticParams() {
  return eventTopics.map((topic) => ({ topic: topic.slug }));
}

export async function generateMetadata({ params }: PageProps<"/topics/[topic]">): Promise<Metadata> {
  const { topic: slug } = await params;
  const topic = findEventTopicBySlug(slug);

  if (!topic) notFound();

  return {
    title: topic.title,
    description: topic.description,
    alternates: { canonical: topic.path },
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: topic.path,
      siteName: SITE_NAME,
      title: topic.title,
      description: topic.description,
      images: SITE_OPEN_GRAPH_IMAGES,
    },
    twitter: {
      card: "summary_large_image",
      title: topic.title,
      description: topic.description,
      images: [SITE_OPEN_GRAPH_IMAGE_PATH],
    },
  };
}

export default async function TopicPage({ params }: PageProps<"/topics/[topic]">) {
  const { topic: slug } = await params;
  const topic = findEventTopicBySlug(slug);
  if (!topic) notFound();

  return <EventBrowsePage topic={topic} />;
}
