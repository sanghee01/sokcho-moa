import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { iconProps } from "@/components/ui/icon";
import { textLinkClassName } from "@/components/ui/link-styles";
import type { AnalyticsDataAttributes } from "@/lib/analytics/events";
import { toSafeHttpUrl } from "@/lib/url";

/**
 * 상세 핵심 정보의 한 행(.ai/DESIGN.md Components > FactList). 행사·가볼만한 곳 상세가 함께 쓴다(2026-11-29 각 feature에서 옮김).
 * 라벨은 화면 읽기 프로그램용으로 남기고, 화면에는 아이콘과 값만 보인다. `<dl>` 안에 둔다.
 */
export function FactRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
      <span className="mt-0.5 shrink-0 text-content-subtle">{icon}</span>
      <dt className="sr-only">{label}</dt>
      <dd className="min-w-0 flex-1 text-body text-content-strong">{children}</dd>
    </div>
  );
}

/**
 * 장소·주소 행 아래의 "네이버 지도" 글자 링크(새 창). 길찾기는 버튼이 아니라 이 링크로 간다(행사·가볼만한 곳 같음, 2026-11-29).
 * 누르는 높이 44px은 지키되 위아래 음수 margin으로 행 높이에는 글자 높이만 남긴다. 44px이 그대로 행을 밀어 주소 행이 너무 높았다(2026-11-29).
 */
export function FactMapLink({ href, analytics }: { href: string; analytics: AnalyticsDataAttributes }) {
  const safeHref = toSafeHttpUrl(href);
  if (safeHref === null) return null;
  return (
    <a href={safeHref} target="_blank" rel="noreferrer" {...analytics} className={`-mb-2.5 -mt-2 ${textLinkClassName}`}>
      네이버 지도 <ExternalLink {...iconProps} size={14} /><span className="sr-only">(새 창)</span>
    </a>
  );
}
