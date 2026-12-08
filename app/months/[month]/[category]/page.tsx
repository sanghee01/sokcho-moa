import type { Metadata } from "next";
import { EventMonthPage } from "@/features/events/components/month/event-month-page";
import { formatEventMonthKey, getListedEventMonths } from "@/features/events/model/event-month";
import { eventCategories } from "@/features/events/model/taxonomy";
import { loadEventMonthPage } from "@/features/events/month-page";
import { buildEventMonthMetadata } from "@/features/events/month-seo";

// 달 안에서 한 분야만 보는 페이지(예: /months/2026-11/education). "속초 11월 교육" 같은 검색에 답하고,
// 월별 페이지에서 헤더 분야 탭을 누르면 여기로 온다(2026-11-15 사용자 결정).
// 달 넘김은 매월 1일 크론이 갱신한다. 행사 내용 변경은 온디맨드 갱신이다(2026-12-08).
export function generateStaticParams() {
  return getListedEventMonths().flatMap((month) => (
    eventCategories.map((category) => ({ month: formatEventMonthKey(month), category }))
  ));
}

export async function generateMetadata({ params }: PageProps<"/months/[month]/[category]">): Promise<Metadata> {
  const { month, category } = await params;
  return buildEventMonthMetadata(await loadEventMonthPage(month, category));
}

export default async function MonthCategoryPage({ params }: PageProps<"/months/[month]/[category]">) {
  const { month, category } = await params;
  return <EventMonthPage data={await loadEventMonthPage(month, category)} />;
}
