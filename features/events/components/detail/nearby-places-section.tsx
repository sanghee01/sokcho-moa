import { ChevronRight, Map } from "lucide-react";
import type { ReactNode } from "react";
import { AnalyticsViewTracking } from "@/components/analytics/analytics-view-tracking";
import { getButtonClassName } from "@/components/ui/button-styles";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import type { EventCategory } from "@/features/events/model/taxonomy";
import { analyticsData } from "@/lib/analytics/events";

const mapLinkLabel = "주변 명소 지도에서 보기";

export function NearbyPlacesSection({ venueName, category, mapHref, resultCount, children }: {
  venueName: string;
  category: EventCategory;
  mapHref: string;
  resultCount: number;
  children: ReactNode;
}) {
  const properties = { event_category: category, result_count: resultCount };
  return (
    <section aria-labelledby="nearby-places-title" className="mt-14 px-4 lg:px-0">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id="nearby-places-title" className="text-title-2 text-content-strong">행사장 주변 가볼만한 곳</h2>
          <p className="mt-1 wrap-anywhere text-caption text-content-subtle">{venueName} 기준 · 직선거리</p>
        </div>
        <TransitionLink
          href={mapHref}
          showPendingIndicator={false}
          className="group -mr-2 hidden min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-control px-2 text-label font-semibold text-primary-text hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:inline-flex"
          {...analyticsData("nearby_map_clicked", { ...properties, link_position: "nearby_header" })}
        >
          <Map {...iconProps} className="size-4 shrink-0" />
          <span>{mapLinkLabel}</span>
          <ChevronRight {...iconProps} className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
        </TransitionLink>
      </div>
      <AnalyticsViewTracking name="nearby_places_viewed" properties={properties}>
        {children}
      </AnalyticsViewTracking>
      <div className="mt-4 lg:hidden">
        <TransitionLink
          href={mapHref}
          showPendingIndicator={false}
          className={getButtonClassName({ variant: "tonal", size: "md", width: "full" })}
          {...analyticsData("nearby_map_clicked", { ...properties, link_position: "nearby_footer_button" })}
        >
          <Map {...iconProps} className="size-4 shrink-0" />
          <span>{mapLinkLabel}</span>
          <ChevronRight {...iconProps} className="size-4 shrink-0" />
        </TransitionLink>
      </div>
    </section>
  );
}
