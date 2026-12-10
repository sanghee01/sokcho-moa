import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { getButtonClassName } from "@/components/ui/button-styles";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import type { AnalyticsDataAttributes } from "@/lib/analytics/events";

/**
 * 홈의 한 구역 틀(.ai/DESIGN.md 홈, 홈 요약 명세 v1 2-2·3·4). 행사(features/events)와 가볼만한 곳(features/places)이 함께 써서 여기에 둔다.
 * 제목(h2)과 옆 기간 캡션 → 내용 → "전체 보기" 버튼. 버튼은 lg 미만에서 내용 아래 폭 전체, lg 이상에서 제목 줄 오른쪽 끝(자기 폭)에 둔다.
 * 캡션은 h2 밖에 두어 구역 이름(aria-labelledby)이 날짜에 따라 바뀌지 않게 한다.
 * 버튼 문구에는 검색어("속초 행사", "속초 가볼만한 곳")를 일부러 넣는다. "더보기"로 줄이지 않는다(2026-12-09 사용자 결정).
 */
export function HomeSection({ titleId, title, caption, viewAll, children }: {
  titleId: string;
  title: string;
  caption?: string;
  viewAll: { href: string; label: string; data: AnalyticsDataAttributes };
  children: ReactNode;
}) {
  function renderViewAll(width: "full" | "content") {
    return (
      <TransitionLink
        href={viewAll.href}
        pendingLabel={`${viewAll.label} 불러오는 중`}
        showPendingIndicator={false}
        {...viewAll.data}
        className={getButtonClassName({ variant: "tonal", width })}
      >
        {viewAll.label}
        <ChevronRight {...iconProps} size={16} />
      </TransitionLink>
    );
  }

  return (
    <section aria-labelledby={titleId} className="mt-8 lg:mt-12">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 id={titleId} className="text-title-2 text-content-strong">{title}</h2>
          {caption !== undefined && <p className="text-caption text-content-subtle tabular-nums">{caption}</p>}
        </div>
        <div className="hidden shrink-0 lg:block">{renderViewAll("content")}</div>
      </div>
      <div className="mt-3 lg:mt-4">{children}</div>
      <div className="mt-4 lg:hidden">{renderViewAll("full")}</div>
    </section>
  );
}
