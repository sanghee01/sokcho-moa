import type { Event } from "@/features/events/model/event";
import { resolveEventApplicationState, type ApplicationState } from "@/features/events/model/event-state";
import { audienceLabels, categoryLabels, type EventAudience, type EventCategory } from "@/features/events/model/taxonomy";
import { SEOUL_TIME_ZONE } from "@/lib/seoul-time";

// 화면 표기는 0을 채운 문자열 조각("07")이 필요해 lib/seoul-time의 숫자 조각 대신 formatter를 따로 둔다.
const datePartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: SEOUL_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const numberFormatter = new Intl.NumberFormat("ko-KR");

export const applicationStateLabels: Record<ApplicationState, string> = {
  not_applicable: "별도 신청 없음",
  upcoming: "신청 예정",
  open: "신청 가능",
  closing_today: "오늘 마감",
  closed: "신청 마감",
};

export function formatDate(value: string | null) {
  if (!value) return "확인 필요";
  const parts = getDateParts(value);
  return parts ? `${parts.year}.${parts.month}.${parts.day}` : "확인 필요";
}

export function formatDateRange(start: string | null, end: string | null) {
  if (!start && !end) return "확인 필요";
  if (!start) return formatDate(end);
  if (!end) return formatDate(start);
  const startLabel = formatDate(start);
  const endLabel = formatDate(end);
  return startLabel !== endLabel ? `${startLabel} ~ ${endLabel}` : startLabel;
}

const koreanWeekdays = ["일", "월", "화", "수", "목", "금", "토"];

export const SHORT_DATE_UNKNOWN_LABEL = "날짜 확인 필요";

export interface ShortDateLabel {
  /** 화면에 보이는 짧은 표기(예: "10.3", 하루 행사는 "7.25 (토)") */
  label: string;
  /** 기계가 읽는 서울 날짜(예: "2026-10-03"). HTML time 요소의 dateTime에 쓴다. */
  dateTime: string;
}

/**
 * 목록용 짧은 날짜 표기(.ai/DESIGN.md Typography > 날짜·시간 표기). 하루 행사는 "7.25 (토)",
 * 여러 날 행사는 "10.3 – 11.21". 올해(KST)가 아닌 날짜가 섞이면 연도를 붙인다.
 */
export function formatShortDateRange(start: string | null, end: string | null, now = new Date()) {
  const labels = getShortDateRangeLabels(start, end, now);
  if (!labels) return SHORT_DATE_UNKNOWN_LABEL;
  return labels.end ? `${labels.start.label} – ${labels.end.label}` : labels.start.label;
}

/**
 * formatShortDateRange를 날짜별로 나눈 값. 화면 글자는 같고, 날짜마다 서울 날짜를 붙인다.
 * 올해 행사는 화면에 연도가 없어서, 본문만 읽는 크롤러도 연도를 알 수 있게 상세 핵심 정보가 time 요소로 쓴다(2026-11-15).
 * 하루 행사는 end가 null이다.
 */
export function getShortDateRangeLabels(start: string | null, end: string | null, now = new Date()) {
  const startParts = start ? getDateParts(start) : null;
  if (!startParts) return null;
  const endParts = end ? getDateParts(end) : null;
  const currentYear = getDateParts(now.toISOString())?.year;
  const withYear = startParts.year !== currentYear || Boolean(endParts && endParts.year !== currentYear);
  function toLabel(parts: DateParts, suffix = ""): ShortDateLabel {
    return {
      label: `${withYear ? `${parts.year}.` : ""}${Number(parts.month)}.${Number(parts.day)}${suffix}`,
      dateTime: `${parts.year}-${parts.month}-${parts.day}`,
    };
  }

  if (!endParts || isSameDateParts(startParts, endParts)) {
    return { start: toLabel(startParts, ` (${weekdayOf(startParts)})`), end: null };
  }
  return { start: toLabel(startParts), end: toLabel(endParts) };
}

/**
 * 문장 속 날짜 표기(검색·공유 설명의 요약 문장). 첫 날짜는 연도를 붙이고, 끝 날짜는 해가 바뀔 때만 붙인다.
 * 여러 날이면 "2026년 11월 6일(금)부터 11월 15일(일)까지", 하루면 "2026년 11월 14일(토)"(2026-11-15).
 */
export function formatSentenceDateRange(start: string | null, end: string | null) {
  const startParts = start ? getDateParts(start) : null;
  if (!startParts) return null;
  const endParts = end ? getDateParts(end) : null;
  const startText = formatSentenceDate(startParts, true);
  if (!endParts || isSameDateParts(startParts, endParts)) return { text: startText, isSingleDay: true };
  return { text: `${startText}부터 ${formatSentenceDate(endParts, endParts.year !== startParts.year)}까지`, isSingleDay: false };
}

function formatSentenceDate(parts: DateParts, withYear: boolean) {
  return `${withYear ? `${parts.year}년 ` : ""}${Number(parts.month)}월 ${Number(parts.day)}일(${weekdayOf(parts)})`;
}

function isSameDateParts(a: DateParts, b: DateParts) {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function weekdayOf(parts: DateParts) {
  return koreanWeekdays[new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day))).getUTCDay()];
}

/**
 * 상세 핵심 정보의 신청 기간. 목록과 같은 짧은 표기를 쓰고, 한쪽 날짜만 있으면 "…까지"·"…부터"로 보여 준다.
 * 신청 기간이 없으면 null이다.
 */
export function formatApplicationPeriod(start: string | null, end: string | null, now = new Date()) {
  if (start && end) return formatShortDateRange(start, end, now);
  if (end) return `${formatShortDateRange(end, null, now)}까지`;
  if (start) return `${formatShortDateRange(start, null, now)}부터`;
  return null;
}

export interface EventApplicationDisplay {
  /** 신청 기간 또는 신청 방식(기간 없이 사전 신청 대상이면 "사전 신청"). 별도 신청 없음이면 null. */
  periodLabel: string | null;
  /** 현재 시각 기준 신청 상태 문구 */
  stateLabel: string;
  state: ApplicationState;
}

/**
 * 상세 핵심 정보의 신청 항목 표기(2026-12-08).
 * 상단 배지·신청 버튼과 같은 기준을 써서, 신청 기간 없이 신청·예매 링크만 있는 행사에서도 "별도 신청 없음"이 나오지 않게 한다.
 */
export function getEventApplicationDisplay(
  event: Pick<Event, "eventStartAt" | "eventEndAt" | "applicationStartAt" | "applicationEndAt" | "applicationUrl">,
  now = new Date(),
): EventApplicationDisplay {
  const state = resolveEventApplicationState(event, now);
  if (state === "not_applicable") {
    return { periodLabel: null, stateLabel: applicationStateLabels.not_applicable, state };
  }
  const periodLabel = formatApplicationPeriod(event.applicationStartAt, event.applicationEndAt, now) ?? "사전 신청";
  return { periodLabel, stateLabel: applicationStateLabels[state], state };
}

/** 신청 마감 행사 상세에서 같은 분야의 진행 중 행사 목록(/topics/{category})으로 안내하는 보조 링크 문구(2026-12-08). */
export function getActiveTopicLinkLabel(category: EventCategory) {
  return category === "other" ? "진행 중인 다른 행사 보기" : `진행 중인 ${categoryLabels[category]} 일정 보기`;
}

export function formatOperatingSchedule(value: string | null) {
  if (!value?.trim()) return "행사 안내 확인";
  return value
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/[ \t]+/g, " "))
    .filter(Boolean)
    .join("\n");
}

export function formatViewCount(value: number) {
  return numberFormatter.format(Math.max(0, value));
}

/** 참여 대상 이름을 " · "로 잇는다. 수집 데이터는 비어 있을 수 있어(DB는 빈 값 허용) 그때는 빈 문자열이다. */
export function formatAudiences(audiences: readonly EventAudience[]) {
  return audiences.map((audience) => audienceLabels[audience]).join(" · ");
}

/** 상세 핵심 정보의 요금. 요금 문구가 없으면 무료 여부로, 그것도 모르면 원문 확인 안내를 보여 준다. */
export function formatPrice(event: Pick<Event, "priceText" | "isFree">) {
  return event.priceText ?? (event.isFree ? "무료" : "요금은 원문에서 확인해 주세요");
}

/** 서울 기준 연·월·일을 0을 채운 문자열로("2026", "07", "05"). 날짜가 아니면 null. */
/** 0을 채운 서울 기준 연·월·일 문자열 조각 */
interface DateParts {
  year: string;
  month: string;
  day: string;
}

function getDateParts(value: string): DateParts | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = datePartsFormatter.formatToParts(date);
  function read(type: Intl.DateTimeFormatPartTypes) {
    return parts.find((part) => part.type === type)?.value;
  }
  const year = read("year");
  const month = read("month");
  const day = read("day");
  if (!year || !month || !day) return null;
  return { year, month, day };
}
