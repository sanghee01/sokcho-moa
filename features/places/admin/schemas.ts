import { z } from "zod";
import { optionalTextField, optionalUrlField } from "@/lib/form-data";
import { slugSchema } from "@/lib/slug";
import { activityCategories, activityTags, operationStatuses } from "@/features/places/model/activity";

/**
 * 비워 둘 수 있는 날짜 입력(YYYY-MM-DD). 비어 있으면 null.
 * 달력에 있는 날인지는 다시 쓴 날짜가 같은지로 본다. Date.parse만 쓰면 2026-02-31을 3월 3일로 넘겨 통과시키고 DB가 거부했다(2026-11-22 리뷰).
 */
const optionalDateField = z.string().trim().transform((value, context) => {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    context.addIssue({ code: "custom", message: "날짜를 다시 확인해 주세요." });
    return z.NEVER;
  }
  return value;
});

/** 사진 주소: Storage 공개 URL을 포함한 http·https 주소이거나 우리 사이트 정적 파일 경로("/places/…"). 비어 있으면 null. */
const optionalImageUrlField = z.string().trim().transform((value, context) => {
  if (!value) return null;
  if (/^\/places\/[a-z0-9-]+\.webp$/.test(value)) return value;
  const parsed = optionalUrlField.safeParse(value);
  if (!parsed.success) {
    context.addIssue({ code: "custom", message: "사진 주소는 http(s) 주소이거나 /places/…webp 경로여야 합니다." });
    return z.NEVER;
  }
  return parsed.data;
});

export const placeFormSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().pipe(slugSchema),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  summary: optionalTextField,
  address: optionalTextField,
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  imageUrl: optionalImageUrlField,
  imageCredit: optionalTextField,
  imageSourceUrl: optionalUrlField,
  imageAlt: optionalTextField,
  officialUrl: optionalUrlField,
  mapUrl: optionalUrlField,
  isPublished: z.boolean(),
  // 아래는 즐길거리 목록·상세에 쓰는 값이다. 분류를 비우면 사이트 어디에도 보이지 않는다(2026-11-21 행사 상세의 주변 명소 구역을 뺌).
  activityCategory: z.union([z.literal("").transform(() => null), z.enum(activityCategories, { message: "가볼만한 곳 분류를 다시 골라 주세요." })]),
  tags: z.array(z.enum(activityTags)),
  description: optionalTextField,
  hoursSummary: optionalTextField,
  closedSummary: optionalTextField,
  priceSummary: optionalTextField,
  phone: optionalTextField,
  parkingSummary: optionalTextField,
  cautions: optionalTextField,
  bookingUrl: optionalUrlField,
  operationStatus: z.enum(operationStatuses, { message: "운영 상태를 다시 골라 주세요." }),
  statusNote: optionalTextField,
  statusNoteUntil: optionalDateField,
  verifiedOn: optionalDateField,
}).superRefine((place, context) => {
  // 사진은 출처 표시가 조건인 것만 쓴다. 출처 없이 사진만 저장하면 DB 제약에도 막힌다.
  if (place.imageUrl !== null && place.imageCredit === null) {
    context.addIssue({ code: "custom", path: ["imageCredit"], message: "사진을 실으려면 출처 문구를 함께 적어 주세요." });
  }
});

export const placeDeleteSchema = z.object({
  id: z.string().uuid(),
  confirmation: z.literal("delete"),
});

/** 목록·수정 화면의 "홈 노출" 버튼 입력(2026-12-10). */
export const placeHomeFeaturedSchema = z.object({
  id: z.string().uuid(),
  featured: z.boolean(),
});
