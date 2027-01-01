# app/AGENTS.md

`app/`의 라우트·페이지 규칙입니다. 저장소 전체 규칙은 [루트 AGENTS.md](../AGENTS.md), 화면 명세는 [.ai/DESIGN.md](../.ai/DESIGN.md) 코어와 작업 대상 [public-pages.md](../.ai/design/public-pages.md)·[admin-pages.md](../.ai/design/admin-pages.md)에 있습니다.
라우트 목록과 데이터 흐름은 [docs/architecture.md의 라우트](../docs/architecture.md#라우트)를 봅니다.

## 페이지의 역할

- `page.tsx`·`layout.tsx`는 데이터 함수를 부르고 `features/<도메인>/components`를 조립합니다. 필터·정렬·상태 계산 같은 도메인 로직은 `features/*/model`에 둡니다.
- 페이지에서 Supabase client를 직접 만들지 않고 `features/*/queries.ts`의 조회 함수를 부릅니다.
- `params`·`searchParams`는 zod나 `features/*/model`의 parse 함수로 검증한 뒤 씁니다(예: `parseEventFilters`).
- page props 타입은 Next.js 전역 helper `PageProps<"/route">`를 씁니다. 경로 문자열에서 `params` 타입이 만들어집니다.
- 여러 페이지가 같은 윗부분(배너 등)을 쓰면 route group의 공통 `layout.tsx`에 둡니다. 탭을 바꿀 때 페이지 전체가 다시 그려지지 않습니다(예: `app/(event-browse)/layout.tsx`).
- `export default`는 Next.js가 요구하는 파일(page, layout, loading, error, not-found, route 메타 파일)에만 씁니다. 같은 폴더의 보조 파일은 named export입니다.

## 정적 생성(SSG) · 온디맨드 갱신 · CSR 시각 보정 (2026-12-08 전환)

- 공개 페이지는 시간 기반 ISR 없이 **SSG + 관리자 저장 시 온디맨드 갱신**(`updateTag` + `revalidatePath`)으로 서빙합니다. 사이트맵과 `/months/**`의 달 넘김만 매월 1일 09:00 KST 크론(`app/api/cron/month-boundary`)이 갱신합니다.
- 현재 시각(`new Date()`)이나 URL 쿼리(`?status=closed`, `?sort=views`)에 따라 바뀌는 UI는 서버를 동적(SSR)·시간 기반 ISR로 만들지 않고 브라우저(Client Component, `lib/use-current-time.ts`)에서 보정합니다.
- 정적 페이지 안에서 `useSearchParams()`를 쓰는 경우, `<Suspense>`의 `fallback`에 기본 본문 HTML을 그대로 담아 JS 없는 크롤러도 모든 콘텐츠를 읽게 합니다(예: `features/events/components/browse/event-browse-page.tsx`). `loading.tsx`로 본문을 푸터 뒤 숨김 영역으로 미루지 않습니다.
- 예전 검색 주소(`/?q=`), 예전 분야 주소(`/?category=`), 예전 목록 조건 주소(`/?status=`·`sort`·`when`·`application`·`audience`·`free` → `/events`), `/months`, `/calendar`, 없는 토픽 404처럼 검색엔진·북마크에 진짜 상태 코드(307·308·404)가 가야 하는 경로는 `proxy.ts`에서 먼저 처리합니다.
- `generateStaticParams`는 빈 배열일 때 `lib/static-params.ts`를 씁니다.
- 화면이 공통 틀(하단 탭·푸터·헤더)의 모양을 바꾸는 CSS는 `components/layout/visible-page-style.tsx`로 그 화면 안에 둡니다.

## 관리자 페이지

- `app/admin/` 아래 각 `page.tsx`는 직접 `requireAdmin()`을 부릅니다. layout에서만 확인하지 않습니다(layout은 페이지 이동 때 다시 실행되지 않음).
- 관리자 쓰기는 페이지가 아니라 `features/<도메인>/admin/actions.ts`의 server action이 하고, action도 다시 인가합니다.

## 개인정보 처리방침

- `app/privacy/page.tsx`를 고치거나 새 수집 항목(알림 구독 등)을 더할 때, 법률 검토 전인 문구를 먼저 사용자에게 알리고 확인받습니다: 국외 이전 근거(법 제28조의8 제1항 제3호로 적음), 보유 기간 표현(2026-11-08 사용자 결정, 근거는 개인 메모 09 GA 검토 10절).

## 검증

- route를 추가·삭제하거나 정적 생성(`generateStaticParams`, `revalidate`)을 바꾸면 `pnpm test:e2e` 전체를 돌립니다.
