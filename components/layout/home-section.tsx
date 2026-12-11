import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import type { AnalyticsDataAttributes } from "@/lib/analytics/events";

/**
 * 홈의 한 구역 틀(.ai/DESIGN.md 홈, 홈 요약 명세 v1 2-2·3·4). 행사(features/events)와 가볼만한 곳(features/places)이 함께 써서 여기에 둔다.
 * 제목(h2)과 옆 기간 캡션 → 내용 → "전체 보기" 글자 링크(모든 폭에서 내용 아래 가운데).
 * 2026-12-11 오너 요청: 네모 버튼(tonal)은 글자가 가운데로 맞지 않아 보여, 배경·테두리 없는 글자 + 오른쪽 화살표 링크로 바꿨다.
 * 누르는 높이 44px은 min-h-11로 지키고, 글자와 화살표는 items-center로 한 줄 세로 가운데에 맞춘다.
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
  return (
    <section aria-labelledby={titleId} className="mt-8 lg:mt-12">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 id={titleId} className="text-title-2 text-content-strong">{title}</h2>
        {caption !== undefined && <p className="text-caption text-content-subtle tabular-nums">{caption}</p>}
      </div>
      <div className="mt-3 lg:mt-4">{children}</div>
      <div className="mt-2 flex justify-center">
        <TransitionLink
          href={viewAll.href}
          pendingLabel={`${viewAll.label} 불러오는 중`}
          showPendingIndicator={false}
          {...viewAll.data}
          className="inline-flex min-h-11 items-center gap-0.5 rounded-control px-2 text-label font-medium text-content-muted hover:text-content-strong"
        >
          {viewAll.label}
          <ChevronRight {...iconProps} size={18} />
        </TransitionLink>
      </div>
    </section>
  );
}
