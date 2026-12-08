import type { Metadata } from "next";
import { EventMonthPage } from "@/features/events/components/month/event-month-page";
import { formatEventMonthKey, getListedEventMonths } from "@/features/events/model/event-month";
import { loadEventMonthPage } from "@/features/events/month-page";
import { buildEventMonthMetadata } from "@/features/events/month-seo";

// 달 넘김(이전·다음 링크)은 매월 1일 크론이 갱신한다. 행사 내용 변경은 온디맨드이고, 진행·종료 구역은 브라우저 현재 시각으로 보정한다(2026-12-08).
export function generateStaticParams() {
  return getListedEventMonths().map((month) => ({ month: formatEventMonthKey(month) }));
}

export async function generateMetadata({ params }: PageProps<"/months/[month]">): Promise<Metadata> {
  const { month } = await params;
  return buildEventMonthMetadata(await loadEventMonthPage(month));
}

export default async function MonthPage({ params }: PageProps<"/months/[month]">) {
  const { month } = await params;
  return <EventMonthPage data={await loadEventMonthPage(month)} />;
}
