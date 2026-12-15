import type { ReactNode } from "react";
import { VisiblePageStyle } from "@/components/layout/visible-page-style";
import { getButtonClassName } from "@/components/ui/button-styles";
import { ShareButton, type ShareContentType } from "@/components/ui/share-button";
import type { AnalyticsDataAttributes } from "@/lib/analytics/events";
import { toSafeHttpUrl } from "@/lib/url";

/** 하단 바의 밖으로 나가는 버튼 하나(새 창). analytics는 analyticsData로 만든 클릭 이벤트 속성이다. icon은 글자 앞 16px 아이콘(없어도 됨). */
export interface ActionBarLink {
  href: string;
  label: string;
  icon?: ReactNode;
  variant?: "primary" | "accent" | "tonal" | "neutral" | "secondary";
  analytics: AnalyticsDataAttributes;
}

// 행동 바가 있는 동안 모바일 하단 탭을 숨기고, 바 높이(위 테두리 1px + 버튼 + 위아래 여백)만큼 페이지 아래 여백을 둔다. lg에서는 바가 본문 안으로 들어가 여백이 없다.
// 상세 화면이 보일 때만 켠다(VisiblePageStyle). 예전에는 globals.css의 :has() 규칙이라 숨긴 상세가 목록의 하단 탭까지 숨겼다(2026-11-24 리뷰).
const BOTTOM_ACTION_BAR_PAGE_CSS = `@layer base {
  :root { --bottom-chrome-height: 4.8125rem; }
  @media (width >= 64rem) { :root { --bottom-chrome-height: 0rem; } }
  [data-bottom-nav] { display: none; }
}`;

/**
 * 상세의 행동 버튼 줄(.ai/DESIGN.md Components > BottomActionBar). 행사·가볼만한 곳 상세가 함께 쓴다(2026-11-29 사용자 결정: 같은 배치로 통일).
 * 순서는 accent(신청·예매·예매하기, 있을 때만) → primary(행사 안내·공식 홈페이지) → 공유하기다. 모바일은 화면 아래에 고정하고 lg에서는 본문 안에 둔다.
 * 둘 다 눈에 띄어야 해서 채운 버튼으로 두고 색으로 구분한다(상황마다 색이 바뀌어 헷갈렸음, 2026-11-07 사용자 결정).
 * accent가 있으면 accent가 남는 폭을 쓰고 primary는 글자 폭만, 없으면 primary가 남는 폭을 쓴다.
 * 아래 여백은 20px + safe area다. 12px이면 실제 iPhone에서 화면 둥근 모서리에 버튼 왼쪽 아래가 잘렸다(2026-11-07).
 * 하단 바만큼의 페이지 아래 여백은 body에 둔다(globals.css의 --bottom-chrome-height).
 */
export function BottomActionBar({
  accentLink,
  primaryLink,
  share,
}: {
  accentLink: ActionBarLink | null;
  primaryLink: ActionBarLink;
  /** isCompactOnMobile: sm 미만에서 공유하기를 아이콘만 보인다. 버튼 글자가 길어 자리가 모자란 화면만 켠다. */
  share: { path: string; contentType: ShareContentType; itemId: string; isCompactOnMobile?: boolean };
}) {
  const safeAccentHref = accentLink !== null ? toSafeHttpUrl(accentLink.href) : null;
  const safePrimaryHref = toSafeHttpUrl(primaryLink.href);
  const hasAccentLink = accentLink !== null && safeAccentHref !== null;

  return (
    <div
      data-bottom-action-bar
      className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-line bg-surface px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-floating lg:static lg:z-auto lg:mt-6 lg:border-t-0 lg:bg-transparent lg:p-0 lg:shadow-none"
    >
      {/* style 요소는 화면에 그려지지 않아 flex 칸을 차지하지 않는다. */}
      <VisiblePageStyle css={BOTTOM_ACTION_BAR_PAGE_CSS} />
      {accentLink !== null && safeAccentHref !== null && (
        <a href={safeAccentHref} target="_blank" rel="noopener noreferrer" {...accentLink.analytics} className={`${getButtonClassName({ variant: accentLink.variant ?? "accent" })} min-w-0 flex-1`}>
          {accentLink.icon}{accentLink.label}<span className="sr-only"> (새 창)</span>
        </a>
      )}
      {safePrimaryHref !== null && (
        <a
          href={safePrimaryHref}
          target="_blank"
          rel="noopener noreferrer"
          {...primaryLink.analytics}
          className={`${getButtonClassName({ variant: primaryLink.variant ?? "primary" })} ${hasAccentLink ? "shrink-0" : "min-w-0 flex-1"}`}
        >
          {primaryLink.icon}{primaryLink.label}<span className="sr-only"> (새 창)</span>
        </a>
      )}
      <ShareButton path={share.path} contentType={share.contentType} itemId={share.itemId} isCompactOnMobile={share.isCompactOnMobile} />
    </div>
  );
}
