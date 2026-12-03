import { z } from "zod";

// 브라우저에도 노출되는 공개 환경 변수. NEXT_PUBLIC_ 값은 빌드할 때 코드에 그대로 박힌다.
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * canonical·sitemap·JSON-LD·IndexNow에 쓰는 사이트 주소.
 * 설정값이 없으면 Vercel 시스템 변수로 실제 배포 주소를 쓰고, Vercel 밖(로컬)에서만 localhost를 쓴다.
 * (예전에는 운영에서 값이 빠지면 조용히 localhost가 되어 검색엔진에 localhost 주소가 나갔다.)
 */
function resolveSiteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export interface RuntimeEnv {
  /** Vercel 위에서 실행 중인지(Vercel이 VERCEL=1을 넣어 줌) */
  isVercel: boolean;
  /** Vercel 배포 종류: production, preview, development. Vercel 밖이면 undefined */
  vercelEnv: string | undefined;
  /** production build로 실행 중인지 */
  isProduction: boolean;
}

/** 실행 환경 정보. 비밀값은 아니지만 process.env를 읽는 곳을 lib/env*.ts로 모은다(lib/AGENTS.md). */
export function getRuntimeEnv(): RuntimeEnv {
  return {
    isVercel: process.env.VERCEL === "1",
    vercelEnv: process.env.VERCEL_ENV || undefined,
    isProduction: process.env.NODE_ENV === "production",
  };
}

/**
 * 지도 탭이 쓰는 네이버 지도 Client ID. 없어도 사이트 나머지는 동작해야 하므로 getPublicEnv에 넣지 않고 따로 읽는다.
 * 로컬·E2E·CI에서 값이 없으면 지도 대신 안내 문구를 보여 준다(2026-11-16).
 */
export function getNaverMapClientId() {
  return process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID?.trim() || null;
}

// Clarity 프로젝트 ID는 불러오기 스크립트 문자열에 그대로 들어가므로 영문 소문자·숫자만 받는다(lib/analytics/clarity.ts).
const clarityProjectIdSchema = z.string().regex(/^[a-z0-9]{6,32}$/, "Clarity 설정 > 개요의 프로젝트 ID(영문 소문자·숫자)를 넣어 주세요.");

/**
 * Microsoft Clarity 프로젝트 ID(2026-11-30). 없으면 Clarity를 불러오지 않을 뿐 사이트는 그대로 동작한다.
 * 값을 잘못 넣으면 빌드에서 멈춰, 엉뚱한 문자열이 운영 화면 스크립트에 들어가지 않게 한다.
 */
export function getClarityProjectId() {
  const value = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim();
  if (!value) return null;
  const parsed = clarityProjectIdSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`NEXT_PUBLIC_CLARITY_PROJECT_ID가 올바르지 않습니다: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SITE_URL: resolveSiteUrl(),
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      `공개 환경 변수 설정이 올바르지 않습니다. 로컬은 \`pnpm db:start\` 후 .env.example을 참고하세요: ${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
