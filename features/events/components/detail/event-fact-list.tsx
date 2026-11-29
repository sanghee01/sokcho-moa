import { CalendarDays, Clock, MapPin, PenLine, Ticket } from "lucide-react";
import { FactMapLink, FactRow } from "@/components/ui/fact-list";
import { iconProps } from "@/components/ui/icon";
import { LiveApplicationStateLabel } from "@/features/events/components/live-event-status";
import type { Event } from "@/features/events/model/event";
import {
  applicationStateLabels,
  formatApplicationPeriod,
  formatOperatingSchedule,
  formatPrice,
  getShortDateRangeLabels,
  SHORT_DATE_UNKNOWN_LABEL,
} from "@/features/events/model/format";
import { createEventMapLinks } from "@/features/events/model/location";
import { pickEventStatusFields } from "@/features/events/model/status-fields";
import { resolveEventAddress } from "@/features/events/model/venue";
import { analyticsData } from "@/lib/analytics/events";

/**
 * 행사 날짜. 화면 글자는 목록과 같은 짧은 표기이고, 날짜마다 time 요소로 서울 날짜를 붙인다.
 * 올해 행사는 연도가 화면에 없어서, 본문만 읽는 크롤러도 연도를 알 수 있게 한다(2026-11-15).
 */
function EventDateRange({ start, end }: { start: string; end: string | null }) {
  const labels = getShortDateRangeLabels(start, end);
  if (labels === null) return SHORT_DATE_UNKNOWN_LABEL;
  return (
    <>
      <time dateTime={labels.start.dateTime}>{labels.start.label}</time>
      {labels.end !== null && <>{" – "}<time dateTime={labels.end.dateTime}>{labels.end.label}</time></>}
    </>
  );
}

/**
 * 행사 상세의 핵심 정보: 날짜, 운영 시간, 장소, 요금, 신청(.ai/DESIGN.md Components > FactList). 행 모양은 components/ui/fact-list.tsx를 쓴다.
 * 신청 상태는 시간이 지나면 바뀌므로 브라우저의 현재 시각으로 다시 계산한다. renderedAt은 서버가 그린 시각이다.
 */
export function EventFactList({ event, renderedAt }: { event: Event; renderedAt: string }) {
  // 저장된 주소가 없으면 장소 사전의 시설 주소를 보여 준다. 구조화 데이터와 같은 주소를 쓴다(2026-11-15).
  const address = resolveEventAddress(event);
  const mapLinks = createEventMapLinks(
    event.locationName ?? event.title,
    address,
    event.latitude,
    event.longitude,
  );
  const applicationPeriod = formatApplicationPeriod(event.applicationStartAt, event.applicationEndAt);

  return (
    <section aria-labelledby="facts-title" className="mt-5">
      <h2 id="facts-title" className="sr-only">핵심 정보</h2>
      <dl>
        <FactRow icon={<CalendarDays {...iconProps} />} label="날짜">
          <span className="tabular-nums"><EventDateRange start={event.eventStartAt} end={event.eventEndAt} /></span>
        </FactRow>
        {Boolean(event.operatingHours?.trim()) && (
          <FactRow icon={<Clock {...iconProps} />} label="운영 시간">
            <span className="whitespace-pre-line">{formatOperatingSchedule(event.operatingHours)}</span>
          </FactRow>
        )}
        <FactRow icon={<MapPin {...iconProps} />} label="장소">
          <span className="block">{event.locationName ?? "장소는 원문에서 확인해 주세요"}</span>
          {address !== null && <span className="mt-0.5 block text-label font-normal text-content-muted">{address}</span>}
          {mapLinks !== null && (
            <FactMapLink
              href={mapLinks.naver}
              analytics={analyticsData("map_link_clicked", { event_slug: event.slug, event_category: event.category, link_position: "facts_address", map_method: mapLinks.hasCoordinates ? "coordinates" : "search" })}
            />
          )}
        </FactRow>
        <FactRow icon={<Ticket {...iconProps} />} label="요금">{formatPrice(event)}</FactRow>
        <FactRow icon={<PenLine {...iconProps} />} label="신청">
          {applicationPeriod ? (
            <>
              <span className="tabular-nums">{applicationPeriod}</span>
              {" · "}
              <span className="font-semibold"><LiveApplicationStateLabel status={pickEventStatusFields(event)} renderedAt={renderedAt} /></span>
            </>
          ) : applicationStateLabels.not_applicable}
        </FactRow>
      </dl>
    </section>
  );
}
