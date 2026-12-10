import { z } from "zod";
import { isHttpUrl } from "@/lib/url";

export const HOME_BANNER_TITLE_MAX_LENGTH = 120;
export const HOME_BANNER_LINK_MAX_LENGTH = 2000;

// 사이트 안 경로. "//example.com"은 브라우저가 다른 사이트로 읽어 막는다(DB 제약과 같음).
const SITE_PATH_PATTERN = /^\/(?!\/)\S*$/;

function isHttpUrlOrSitePath(value: string) {
  // 브라우저는 주소의 \를 /로 읽어 "/\evil.com"을 다른 사이트로 연다. 그래서 역슬래시가 든 주소는 모두 막는다(DB 제약과 같음, 2026-12-10).
  if (value.includes("\\")) return false;
  // DB 제약(^https?://)이 소문자만 받으므로 여기서도 소문자 http(s)로 시작하는 주소만 받는다.
  return SITE_PATH_PATTERN.test(value) || (/^https?:\/\/\S+$/.test(value) && isHttpUrl(value));
}

// 이미지 주소는 파일을 가리켜야 해서 "/"만 있는 경로는 받지 않는다(DB 제약 ^(https?://|/[^/])과 같음, 2026-12-09).
function isImageUrl(value: string) {
  return value !== "/" && isHttpUrlOrSitePath(value);
}

const imageUrlField = z.string().trim().refine(isImageUrl, "이미지를 다시 올려 주세요.");

export const homeBannerFormSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim()
    .min(1, "배너 설명을 입력해 주세요.")
    .max(HOME_BANNER_TITLE_MAX_LENGTH, `배너 설명은 ${HOME_BANNER_TITLE_MAX_LENGTH}자까지 쓸 수 있어요.`),
  linkUrl: z.string().trim()
    .min(1, "누르면 갈 주소를 입력해 주세요.")
    .max(HOME_BANNER_LINK_MAX_LENGTH, `주소는 ${HOME_BANNER_LINK_MAX_LENGTH}자까지 쓸 수 있어요.`)
    .refine(isHttpUrlOrSitePath, "주소는 https://로 시작하는 주소나 /로 시작하는 사이트 안 경로로 입력해 주세요."),
  mobileImageUrl: z.string().trim().min(1, "모바일 이미지를 올려 주세요.").pipe(imageUrlField),
  desktopImageUrl: z.string().trim().transform((value) => value || null).pipe(imageUrlField.nullable()),
  isPublished: z.boolean(),
});

export const homeBannerDeleteSchema = z.object({
  id: z.string().uuid(),
  confirmation: z.literal("delete"),
});
