# AGENTS.md

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

위 블록은 Next.js가 관리하므로 직접 수정하지 않습니다.

속초모아 저장소의 공통 작업 원칙·안전 규칙·검증 기준입니다. 영역별 규칙은 하위 `AGENTS.md`(`CLAUDE.md`는 `@AGENTS.md` 연결)에 둡니다.

## 지침 파일 구조

- **작업 경로가 아래에 있으면 해당 문서를 먼저 읽습니다.** 도구가 자동 로드하지 않으면 직접 읽습니다.
- 개인 맥락 메모(`docs/my-docs/portfolio/00-purpose.md`, Git 제외)는 로컬 원본 저장소 폴더에 있을 때만 선택적으로 참고합니다(worktree에는 없음).

| 작업 경로 | 먼저 읽을 문서 | 내용 |
| --- | --- | --- |
| `app/` | [app/AGENTS.md](app/AGENTS.md) | 라우트·페이지, SSG/온디맨드, 관리자 인가 |
| `components/` | [components/AGENTS.md](components/AGENTS.md) | 공통 UI 부품 |
| `features/` | [features/AGENTS.md](features/AGENTS.md) | 도메인 폴더(model, queries, actions, cache) |
| `lib/` | [lib/AGENTS.md](lib/AGENTS.md) | 환경 변수, Supabase client 선택 |
| `supabase/` | [supabase/AGENTS.md](supabase/AGENTS.md) | migration, RLS, DB 함수, pgTAP |
| `tests/` | [tests/AGENTS.md](tests/AGENTS.md) | unit·E2E test 작성 |
| 화면·스타일 | [.ai/DESIGN.md](.ai/DESIGN.md) 코어 + 대상 `.ai/design/*.md` | 토큰·원칙(코어), 공개/관리자/컴포넌트 명세 |
| PR 리뷰 | [.ai/review/REVIEW.md](.ai/review/REVIEW.md), [pr-review](.agents/skills/pr-review/SKILL.md) | 지적 기준, 독립 리뷰 절차 |
| 구조·권한·흐름 | [docs/architecture.md](docs/architecture.md) | 폴더, 라우트, 데이터 흐름, 테이블 권한 |

## 작업 원칙

- 삭제·리팩토링·구조 변경은 사용자가 이해하고 결정한 범위 안에서만 합니다. 필요해 보이면 근거와 함께 제안합니다.
- 이상한 기존 코드는 근거(공식 문서, 저장소의 일관된 패턴, 실패하는 test)를 들어 고치고 보고합니다. 이유를 모르면 추측하지 않고 "이유 확인 필요"로 남깁니다.
- 한 작업은 한 영역의 좁은 변경으로 제한합니다. 제품 동작·데이터 계약·인증·권한·범위 변경 판단이 필요하면 먼저 묻습니다.
- 작업 범위 파악은 요청 대상의 entry point(`app/*/page.tsx`, `features/<도메인>/{components,actions,queries}.ts`)와 가장 가까운 test부터 좁게 읽습니다.
- 방문자 행동(누르기·열기·제출)을 추가·변경하면 GA4 이벤트 필요 여부를 판단합니다. 수치로 결정할 일이 있으면 [analytics-events.md](docs/analytics-events.md), `lib/analytics/events.ts`, E2E를 함께 추가하고, 판단 결과를 완료 보고에 적습니다.

## 의존성과 도구 설정

- 새 패키지 설치, dependency·`pnpm.overrides` 변경, `eslint.config.mjs`·`tsconfig.json`·`next.config.ts`·`vitest.config.ts`·`playwright.config.ts`·`vercel.json`·`.github/workflows/` 수정은 사용자가 직접 지시할 때만 합니다.
- `node_modules` 수정과 `pnpm patch`·`patch-package`는 쓰지 않습니다. 설정 때문에 막히면 멈추고 원인과 선택지를 알립니다.

## 운영 데이터

운영 DB는 실서비스 Supabase 프로젝트 하나뿐입니다.

- 운영 DB에 쓰지 않습니다(`supabase link`, `--remote`, `db push`, `migration repair`, SQL Editor/MCP 쓰기·DDL, Storage 변경 금지). 적용은 사용자가 합니다.
- 운영 DB를 읽어야 하면 SQL을 먼저 보여 주고 허락받은 뒤 읽기 전용으로만 실행합니다.
- 로컬 DB(`pnpm db:start`, `db:reset`, `db:test`, `db:types`)는 Docker 전용이므로 자유롭게 씁니다.
- `.env.local` 등 실제 비밀값 파일을 읽거나 출력하지 않습니다(변수 이름은 `.env.example` 확인). `supabase/review/`는 지정되지 않으면 근거로 쓰지 않습니다.
- 운영 명령·비밀값·커밋된 migration·rollback·생성 타입 수정은 `scripts/agent-guard.mjs`가 hook으로 차단합니다. 막히면 우회하지 말고 알립니다.
- 삭제하면 안 되는 운영 설정과 좌표 조회법은 [docs/operations.md](docs/operations.md)에 있습니다.

## 검증 및 완료

로컬 기본 일괄 검증은 `pnpm check`(`lint` + `typecheck` + `test` + `places:check`)입니다.

| 변경 종류 | 필요한 검증 |
| --- | --- |
| 문서만 변경 | `git diff --check`, `pnpm test tests/unit/repo-invariants.test.ts`, 경로·명령·저장소 사실 확인 |
| 일반 코드 | `pnpm check` (빠른 반복 중에는 `pnpm lint`, `pnpm typecheck`, focused `pnpm test tests/<파일>`) |
| `features/*/model` 순수 로직 | `pnpm check` (날짜 로직은 자정·월말·KST↔UTC 경계 확인) |
| UI·사용자 흐름 | `pnpm check`, 대상 `pnpm test:e2e tests/e2e/<파일>`, `tests/e2e/responsive-layout.spec.ts`. 360·412·768·1280px 확인 화면과 데이터 상태 보고 |
| server action·인증·캐시 | `pnpm check` + [REVIEW.md 데이터·권한](.ai/review/REVIEW.md#데이터권한) 자가 점검 보고 |
| route·`next.config.ts`·정적 생성 | `pnpm check` + `pnpm test:e2e` 전체(production build + 로컬 Supabase) |
| Supabase migration | `pnpm db:reset`, `pnpm db:test`, `pnpm db:types` 후 생성 타입 diff, `pnpm check`, rollback 파일과 운영 전 확인 SQL 보고 |
| `data/attractions.json`·`data/activity-places.json` | `pnpm places:check` |
| dependency·설정 변경(지시 시) | CI(`.github/workflows/ci.yml`) 기준: `pnpm install --frozen-lockfile`, `lint`·`typecheck`·`test`·`audit --prod`·`places:check`(`pnpm check` + `audit --prod`), `db:test`·`db:types` diff, `test:e2e`(내부 `build` 포함) |

- 버그 수정·동작 변경은 실패하는 test를 먼저 확인한 뒤 고치고, 실패→통과 출력을 보고합니다.
- 기존 test assertion 변경·삭제, `.skip`/`.only` 추가는 이유를 들어 먼저 묻습니다. 실행 불가 검증과 무관한 기존 실패는 따로 보고합니다.
- `pnpm lint --fix`는 요청받거나 lint 오류가 확인된 경우에만 실행하고 diff를 검토합니다.

## 코드 규칙

- **ESLint 강제([eslint.config.mjs](eslint.config.mjs))**: `function` 선언(콜백만 화살표), named export(`app/` Next.js 파일만 `export default`), 객체 `interface`, `enum`·`@ts-*`·`eslint-disable`·`process.env` 직접 읽기·`getSession()`·`confirm()`·`toLocaleDateString()`/`getDate()` 금지, `@/` 절대경로 import, JSX `&&` 왼쪽 boolean 강제, `"use client"` 파일의 컴포넌트·hook·타입 외 export 금지, 의존 방향(`app → features → components, lib`, 타 feature는 `model`만).
- **불변식 테스트([repo-invariants.test.ts](tests/unit/repo-invariants.test.ts))**: 관리자 `requireAdmin()`, `server-only`, migration↔rollback 1:1 짝, GA4 이벤트 이름 목록 동기화, `AGENTS.md` 크기·상대 링크, barrel·금지 Tailwind 클래스를 `pnpm test`로 자동 검증.
- **모듈·타입**: `index.ts` barrel 금지, 파일·폴더 kebab-case, 큰따옴표, `any` 금지, 외부 입력은 zod 검증.
- **React**: Server Component 기본(`"use client"` 최소화, 필요한 props만 전달). props 타입은 시그니처에 바로 쓰고 `app/`은 `PageProps<"/route">`. 반복 className은 `xxxClassName`/`getXxxClassName()`.
- **이름**: 이벤트 `handleX`, 콜백 props `onX`, boolean `is`·`has`·`can`·`should`, 고정 설정값 `UPPER_SNAKE_CASE`(단위 `_MS`·`_PX`·`_BYTES`·`_DAYS`), 나머지 `camelCase`, action `xxxAction`, 조회 `getXxx`.
- **화면·스타일**: 역할 토큰만 사용(원색·임의 값 금지, 굵기 `font-normal`~`font-bold`), 모바일 360px 우선(`max-*:` 금지), 터치 44×44px·간격 8px+, 불필요한 화면 문구 금지. 명세는 [.ai/DESIGN.md](.ai/DESIGN.md) 코어 + `.ai/design/*.md`.
- **주석·성능**: 주석은 한국어로 "왜"와 결정 날짜(`(2026-11-06)`). 성능은 `vercel-react-best-practices` 참고(충돌 시 이 문서 우선). 결정 근거는 [docs/decisions/conventions.md](docs/decisions/conventions.md).

## Git

- commit·push는 사용자가 요청할 때만 합니다. 커밋은 작은 작업 묶음 단위로, AI 공동 작업 표시 없이 짧은 개조식(`- `)으로 씁니다.
- 한 작업은 worktree 브랜치 PR 하나이며 `main` squash merge는 사용자가 GitHub에서 합니다(`gh pr merge`는 `agent-guard.mjs`가 차단). 커밋 전 `git diff --cached --stat`을 확인합니다.
- PR 본문은 [pull_request_template.md](.github/pull_request_template.md)(습니다체, 제목은 [pr-assignee-and-labels.yml](.github/workflows/pr-assignee-and-labels.yml) 접두사 + 기능 이름). 구현 세션은 자기 변경을 리뷰하지 않습니다.

## AI 문서 작성 & Language

- 실행 규칙은 실행 시점 파일 한 곳(SSOT, 단일 원본)에만 두고 중복 설명하지 않습니다. 폴더 규칙은 해당 `AGENTS.md`에만 두고 `CLAUDE.md`는 `@AGENTS.md` 한 줄만 유지하며, 다른 파일이 원본인 정보는 복사하지 않고 링크합니다.
- `docs/decisions/`에는 결정 이유(선택·버린 대안)만 짧게 남기고 세부 규격은 원본 파일로 링크합니다.
- 용량 상한: 루트 `AGENTS.md`는 **12KiB**, 폴더별 `AGENTS.md`는 각 **6KiB**보다 작게 유지합니다(Codex 합산 32KiB 상한).
- 설명·보고는 한국어로 쓰고 처음 나오는 기술 용어는 뜻과 이유를 덧붙입니다. 명령·경로·코드·식별자는 영어를 유지합니다.
