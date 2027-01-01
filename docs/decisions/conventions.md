# 코드 규칙 결정 기록

AI가 읽는 규칙 문서(`AGENTS.md`)에는 규칙과 한 구절짜리 이유만 둡니다. 이 문서는 사람이 읽는 기록으로, 규칙을 **언제, 무엇을 근거로**
정했는지 남깁니다. 규칙 본문의 원본은 각 `AGENTS.md`입니다.

## AI 지침 구조 (2026-11-06, 여러 도구로 넓힘 2026-12-03)

- **결정**: 폴더마다 `AGENTS.md`를 원본으로 두고, 도구별 파일은 원본을 불러오는 연결만 둡니다. Codex·Cursor·Antigravity는 `AGENTS.md`를 바로 읽고,
  Claude Code는 같은 폴더의 `CLAUDE.md`(`@AGENTS.md` 한 줄)로 읽습니다.
  예전의 `.ai/RULES.md`, `.ai/CONVENTIONS.md`는 루트와 폴더별 `AGENTS.md`로 나눠 옮겼습니다. 화면 명세(`.ai/DESIGN.md`)와 리뷰 정책(`.ai/review/`)은 그대로 둡니다.
- **이유**: Supabase 규칙은 `supabase/`를 고칠 때만, 화면 규칙은 화면을 고칠 때만 읽히게 하면서 여러 에이전트 도구가 같은 원본을 읽게 하려고.
  2026-12-03 사용자가 Claude Code 외에 Codex·Cursor·Antigravity CLI를 함께 쓰기로 해, Claude 메모리에만 있던 결정을 저장소와 개인 메모로 옮기고 연결을 네 도구로 넓혔습니다.
  - Claude Code는 하위 폴더 파일을 다룰 때 그 폴더의 `CLAUDE.md`를 불러오고, 루트에 `CLAUDE.md`가 있으면 `AGENTS.md`를 따로 읽지 않습니다.
    다른 도구와 파일을 함께 쓸 때 `@AGENTS.md` import를 안내합니다([Claude Code memory](https://code.claude.com/docs/en/memory)).
  - Codex는 루트부터 작업 폴더까지의 `AGENTS.md`를 이어 붙이고, 합계 32KiB까지만 읽습니다. `@` import는 지원하지 않습니다
    ([Codex AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [agents.md](https://agents.md/)).
  - Cursor(2026-11-30부터 이름이 Grok Build)는 루트와 하위 폴더의 `AGENTS.md`와 `CLAUDE.md`를 읽습니다. `.cursor/rules`는 선택이라 쓰지 않습니다
    ([Grok Build rules](https://docs.grok.com/build/agents-window/rules)).
  - Antigravity(CLI는 `agy`)는 시작한 폴더부터 저장소 루트까지의 `AGENTS.md`·`GEMINI.md`를 읽고, 그 아래 하위 폴더의 `AGENTS.md`는
    파일을 다뤄도 읽지 않습니다. 루트 `AGENTS.md`의 "자동으로 불러오지 않았으면 직접 읽습니다"가 이 경우를 맡습니다. 파일당 24KB까지 읽습니다
    ([Antigravity rules](https://antigravity.google/docs/rules), [customization discovery](https://antigravity.google/docs/customization-discovery)).
  - `.claude/rules`의 경로 지정은 Claude 전용이라 쓰지 않았습니다.
  - supabase/supabase 저장소가 같은 방식(폴더별 `AGENTS.md` + `CLAUDE.md`의 `@AGENTS.md`)을 씁니다.
- **고르지 않은 대안**: 봄봄(Bombom-Team/client)처럼 `.ai/`에 원본을 모으고 폴더마다 symlink를 두는 방식. 한 곳에서 볼 수 있지만,
  symlink 위치에서 상대 링크가 깨지고 Claude의 편집이 symlink를 거쳐 쓰지 않으며, 링크를 검사하는 장치가 따로 필요합니다.
- **실행 전 차단(2026-11-06, 도구 공용으로 2026-12-03)**: 예외 없는 운영 안전 규칙은 문장 대신 hook으로 실행 전에 막습니다.
  막는 것은 운영 Supabase 명령(`--remote`, `--linked`, `link`, `db push`, `migration repair`, Supabase 호스트로의 `psql`), 비밀값 파일(.env, .env*.local) 읽기·쓰기,
  커밋된 migration·rollback과 `database.types.ts`의 파일 도구 수정·삭제 및 셸 직접 삭제(`rm`·`git rm`·`unlink`)입니다. 막는 패턴의 원본은 `scripts/agent-guard.mjs` 하나이고, 도구별 설정 파일은 이 스크립트를 부르기만 합니다.
  스크립트가 도구마다 다른 hook 입력을 같은 모양으로 바꿔 검사하고, 도구가 "막음"으로 받는 방식(Claude Code·Codex·Cursor는 exit 2, Antigravity는 JSON)으로 답합니다.
  도구별 입력과 응답은 `tests/unit/agent-guard.test.ts`가 확인합니다.
  - Claude Code: `.claude/settings.json`의 PreToolUse. 같은 파일을 deny 규칙에도 둡니다. Bash deny 규칙은 명령 앞부분만 비교해 `pnpm exec supabase … --remote`를
    놓치므로 hook으로 검사합니다([permissions](https://code.claude.com/docs/en/permissions), [hooks](https://code.claude.com/docs/en/hooks)).
  - Codex: `.codex/hooks.json`의 PreToolUse(`Bash`, 파일 수정 `apply_patch`). 프로젝트를 신뢰하고 `/hooks`에서 검토·승인해야 실행되며,
    linked worktree는 원래 체크아웃의 `.codex/`를 읽습니다([Codex hooks](https://learn.chatgpt.com/docs/hooks)).
  - Cursor: `.cursor/hooks.json`의 `beforeShellExecution`·`beforeReadFile`·`preToolUse`(`Write|StrReplace|Edit|Delete`). Cursor는 `.claude/settings.json` hook도 기본으로 가져오지만,
    가져온 hook은 오류가 나면 통과시키므로 `failClosed`를 단 hook을 따로 둡니다. permission hook이 JSON 응답 없이 끝나면 작업을 막아서 허용도 JSON으로 답합니다
    ([Agents Window hooks](https://docs.grok.com/build/agents-window/hooks), [third-party hooks](https://docs.grok.com/build/agents-window/reference/third-party-hooks)).
  - Antigravity: `.agents/hooks.json`의 PreToolUse(`run_command`·`read_file`·`write_file`·`edit_file`). 입력은 `toolCall.name`·`toolCall.args`(`CommandLine`, `Path`)이고,
    exit 코드가 아니라 stdout JSON의 `decision`(`allow`·`deny`)으로 답합니다. hook 명령은 `.agents/` 폴더에서 실행되므로 스크립트 경로를 `git rev-parse --show-toplevel`로 찾습니다.
    `.claude/settings.json`의 hook과 권한은 가져오지 않고, deny 권한 규칙은 개인 설정(`~/.gemini/antigravity-cli/settings.json`)에만 둘 수 있습니다
    ([Antigravity hooks](https://antigravity.google/docs/hooks), [Migrate from Claude Code](https://antigravity.google/docs/migration/claude-code)).
    2026-12-03 `agy` 1.5.21로 임시 저장소에서 운영 Supabase 명령과 생성 타입 쓰기가 막히고 일반 명령은 통과하는 것을 확인했습니다.
  - 각 도구 문서가 hook을 완전한 경계가 아닌 가드레일로 설명합니다. 사용자가 터미널에서 직접 실행하는 명령은 거치지 않습니다.
- 결정 기록(이 문서)을 AI 문서 밖에 둔 이유: [Claude Code best practices](https://code.claude.com/docs/en/best-practices)는 AI 지침을 짧게,
  코드로 알 수 없는 것만 쓰라고 권합니다. 모든 도구가 매번 읽는 문서의 토큰을 줄입니다.

## Git (2026-11-06, 2026-12-08)

규칙 본문: [루트 AGENTS.md의 Git](../../AGENTS.md#git).

| 규칙 | 이유와 근거 |
| --- | --- |
| 커밋은 작업 묶음 단위로 적게, 피드백 수정은 push 전이면 직전 커밋에 합침 | 2026-11-06 사용자 결정. 단계마다 커밋을 나눠 커밋이 너무 잦았음 |
| 커밋 메시지에 AI 공동 작업 표시를 넣지 않고 본문은 짧은 개조식 | 2026-11-06 사용자 결정 |
| 한 작업은 worktree 브랜치의 PR 하나, `main`에는 squash merge | 2026-12-08 사용자 결정. 2026-12-03의 "PR 없이 fast-forward"를 바꿈. 같은 날 ruleset `main`을 켬. PR 필수, 승인 0명, `quality`·`database`·`browser` 필수, force push와 브랜치 삭제 금지, squash만 허용. secret scanning push protection과 CodeQL default setup도 켬 |
| PR merge는 사용자가 GitHub에서 하고, 에이전트는 `gh pr merge`를 실행하지 않음 | 2026-12-08 사용자 결정. 같은 날 #5·#6을 에이전트가 squash merge함. `scripts/agent-guard.mjs`가 에이전트 셸에서 `gh pr merge`와 pulls merge API를 막음. 사용자가 직접 친 명령은 hook을 거치지 않음 |
| 동시에 하는 작업은 worktree로 나누고 커밋 전 `git diff --cached --stat` | 2026-11-06 한 작업 폴더에서 세 작업이 동시에 돌다 남이 스테이징한 파일이 커밋에 섞임(push 전에 분리). Git의 스테이징 영역은 작업 폴더마다 하나 |
| PR 제목은 기능 이름, 본문(요약·변경 내용·확인 방법)은 습니다체 | 2026-12-10 사용자 결정(2027-01-01 템플릿 개편 반영). `-다`로 끝나는 문장 제목과 본문은 설명문처럼 읽힘. 이전 PR 말투는 체계가 생기기 전이라 기준이 아님 |
| PR 제목 접두사는 Angular 커밋 타입에 `chore`를 더한 것이고, 열리면 같은 라벨이 붙음 | 2026-12-10 사용자 결정. 종류 네 개로 목록은 나뉘지만 `refactor`·`perf`·`build`·`ci`·`test`가 정리로 뭉개지지 않게 [Angular 커밋 타입](https://github.com/angular/angular/blob/main/contributing-docs/commit-message-guidelines.md)을 따름. 현재 타입 표에 없는 `style`·`revert`는 두지 않음. 영역 라벨은 두지 않음 |

2026-12-08 PR 본문은 What·Why·How·확인 방법으로 시작했고, 2027-01-01 여러 주제가 묶인 PR의 첫 화면 가독성을 높이고 본문과 무관한 메타 문구를 줄이기 위해 요약·변경 내용·확인 방법 세 섹션으로 개편했습니다. 요약에는 배경·핵심 결과와 필요 시 UI 스크린샷·Preview 경로, 머지 전·후 주의사항(`> [!IMPORTANT]`)만 둡니다. 변경 내용에는 작동 원리·고른 방식과 버린 대안, 방문자 행동 변경 시 GA4 측정 여부, 서버·DB·인증 변경 시 권한·RLS 경계와 영향이 큰 부수 변경을 적고(2개 이상 주제는 소제목으로 묶음), diff 번역·자잘한 변경·본문과 무관한 메타 문구(내부 리뷰 절차 라벨, 건드리지 않은 범위, 리뷰 가이드, 도구 서명)는 두지 않습니다. 확인 방법에는 Preview 2~4단계 체크리스트(또는 확인 명령)를 적고, 자동 검증 결과는 `<details>`로 접습니다. 오탐 전용 파일은 두지 않고, publishable key 예외는 REVIEW.md의 지적하지 말 것에 둡니다. 독립 리뷰 절차는 `.agents/skills/pr-review/SKILL.md`이고, 재검사는 PR을 열기 전 3회까지입니다(2026-12-08 같은 날 수정). 고칠 수 있는 지적은 push 전 커밋에 넣고, 회차 기록은 노션 카드 본문에 한 줄로 남깁니다. 사용자가 보는 PR 코멘트는 결론 하나이며 결정 필요, 남은 지적, 위험도를 적습니다. 2026-12-10부터는 그 아래에 일곱 절 체크리스트 요약을 절·결과·이유 표로 붙입니다. 결론만으로는 리뷰가 무엇을 봤는지 PR에서 알 수 없었기 때문입니다(사용자 결정). `파일:줄` 근거는 그대로 노션 카드 속성에 둡니다. 사용자만 고를 수 있는 것은 PR 전에 구현 채팅에서 고릅니다. 노션 작업 카드는 [속초모아 작업](https://app.notion.com/p/430a3b1d714581f69340ecd7723df908)이고, `.agents/skills/notion-task-sync/SKILL.md`가 상태·위험도·결정 필요·체크리스트를 맞춥니다. `확인`과 `이해한 것`은 덮어쓰지 않습니다. 카드에서 구현을 자동으로 시작하는 흐름은 만들지 않았습니다. `public`·`private`의 RLS 누락, `for all` 정책, `search_path` 없는 `security definer`는 `supabase/tests/database/10_schema_security_invariants.test.sql`이 확인합니다.

## 기존 코드 고치기 (2026-11-06)

- **결정**: 이상한 기존 코드는 근거(공식 문서, 저장소의 일관된 패턴, 실패하는 test)를 들어 고치고 보고합니다. 이유를 모르는 코드를 설명할 때는 추측하지 않습니다.
  규칙 본문: [루트 AGENTS.md의 작업 원칙](../../AGENTS.md#작업-원칙).
- **이유**: 기존 코드는 설계 없이 AI에게 기능을 시켜 만들어 사용자도 의도를 모릅니다. 매번 묻는 것은 진행만 막습니다.
  삭제·구조 변경, 운영 DB 쓰기, 공개 URL 변경, 되돌릴 수 없는 작업, 의존성·설정 변경은 그대로 먼저 묻습니다.

## 운영 설정 문서 (2026-12-03)

- **결정**: 코드 밖 운영 설정(도메인·리다이렉트, 검색 등록 확인 파일·레코드, Auth Site URL)과 장소 좌표 찾는 법을 [docs/operations.md](../operations.md)에 둡니다.
- **이유**: 대시보드에만 있거나 코드가 부르지 않는 파일이라, 저장소만 보는 에이전트가 정리 대상으로 오해할 수 있습니다.
  장소 좌표에서 캡차를 요구하는 검색 API를 쓰지 않는 것은 2026-11-21 사용자 결정입니다.

## 테스트 (2026-11-06)

사용자가 AI 제안을 일단 채택하고 쓰면서 고치기로 했습니다. 규칙 본문: [루트 AGENTS.md의 검증 및 완료](../../AGENTS.md#검증-및-완료), [tests/AGENTS.md](../../tests/AGENTS.md), [supabase/AGENTS.md](../../supabase/AGENTS.md).

| 규칙 | 이유와 근거 |
| --- | --- |
| 버그는 실패하는 test로 먼저 재현 | 실패를 확인하지 않은 test는 처음부터 통과해 아무것도 보호하지 않을 수 있음. [Claude Code best practices](https://code.claude.com/docs/en/best-practices), Simon Willison red/green TDD |
| 기존 test를 바꾸거나 지우기 전에 묻기 | AI는 test를 고쳐 통과시키는 경향이 있음. ImpossibleBench(arXiv 2510.20270): Claude 계열 부정행위의 79% 이상이 test 수정 |
| 동작을 검사하고 구현 세부는 검사하지 않기 | 구현 세부 test는 리팩토링마다 깨지고 실제 버그는 잡지 못함. Google SWE book 12장, Testing Trophy. 화면 배치 예외(가로 넘침, 첫 화면 노출)는 디자인 개편 지침을 정하며 추가 |
| 권한을 바꾸면 pgTAP에 허용·거부 test | DB 권한은 마지막 방어선이고 RLS 거부는 오류 없이 0행이 됨. [Supabase RLS testing](https://supabase.com/docs/guides/database/postgres/testing-row-level-security) |

### 남길 가치가 있는 test (2026-11-24)

CI의 browser 작업이 11-22부터 계속 실패했다. 가짜 지도 SDK가 실제 배치와 다른 위치를 알려 핀을 누를 수 없었고, 바깥 리조트 누리집을 실제로 연 새 창 test가 CI에서 응답을 기다렸다.
이어 E2E 171개·unit 73개 파일을 점검해 기능이 깨져도 통과하는 test, 설정값을 그대로 옮긴 test, 다른 test 순서에 기대는 test를 찾았다. 사용자 요청으로 리서치한 기준을 규칙으로 정했다.
규칙 본문: [tests/AGENTS.md](../../tests/AGENTS.md#남길-가치가-있는-test-2026-11-24).

| 규칙 | 이유와 근거 |
| --- | --- |
| 기능이 깨지면 실패하고 리팩토링에는 통과하는 test만 둔다 | 좋은 test의 네 기준 중 "회귀를 잡는 힘"과 "리팩토링 내성"은 둘 다 있어야 가치가 있다. Khorikov, *Unit Testing Principles, Practices, and Patterns* 4장. 구현에 묶인 test는 해로운 변경 감지기가 된다(Google Testing Blog, "Change-Detector Tests Considered Harmful", 2015) |
| 한 동작은 한 층에서 한 번 | E2E는 느리고 흔들리며 유지 비용이 크다. 논리는 아래 층에서 보고 E2E는 여정만 본다. Google Testing Blog "Just Say No to More End-to-End Tests"(2015), Testing Trophy(Kent C. Dodds) |
| 우리가 통제하는 것만, 바깥 요청은 막거나 가짜 응답 | Playwright Best Practices "Avoid testing third-party dependencies". 이번 CI 실패의 직접 원인 |
| 역할·이름으로 찾고 web-first assertion으로 기다림, `waitForTimeout`·`networkidle` 금지 | Playwright Best Practices "Use locators", "Use web first assertions". 고정 대기는 느린 CI에서 흔들린다 |
| test끼리 독립, DB를 바꾸면 정리 | Playwright Best Practices "Make tests as isolated as possible". 정리하지 않은 관리자 E2E가 쌓여 다른 test의 첫 페이지 가정을 깨뜨릴 수 있었다 |
| 시각에 기대는 seed는 하루 이상 여유 | seed 날짜가 `db:reset` 시각 기준이라 6시간 뒤 신청 마감 행사 때문에 "진행 중 7개" test가 로컬에서 거짓으로 실패했다(2026-11-24) |
| flaky는 고치거나 지움 | 재시도로만 통과하는 test는 비용이 크고 신뢰를 낮춘다(Fuchsia testing best practices). 재시도를 늘리면 진짜 회귀도 가려진다 |

## 화면·스타일 (2026-11-06)

사용자가 디자인 개편 "추천안"을 채택하고 지침 갱신을 지시했습니다. 규칙 본문: [루트 AGENTS.md의 코드 규칙](../../AGENTS.md#코드-규칙), 명세: [.ai/DESIGN.md](../../.ai/DESIGN.md).

| 규칙 | 이유와 근거 |
| --- | --- |
| 색·글자·모서리는 역할 토큰으로만 | 2026-11-06 진단에서 원색 class가 약 380곳. 같은 의미가 화면마다 다른 색이 되고 브랜드색 변경이 어려움. 역할 이름은 앱으로 옮길 때도 씀. Tailwind v4 `@theme`, [DTCG 2025.10](https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/) |
| 모바일 화면을 기본으로 class 작성 | 사용자의 84.6%가 모바일(GA4, 2026-10-09~11-05) |
| 터치 대상 44px 이상 | WCAG 2.2(24px)보다 넉넉한 Apple 44pt. 모바일 사용자와 50대 이상 주민, 앱 전환 고려 |
| 방문자에게 필요 없는 문장은 화면에 쓰지 않음(2026-11-15) | 월별 페이지에 넣은 "행사는 모두 N개예요", "○일 기준으로 모두 끝났어요"를 사용자가 보고 "사용자 입장에서 알 필요 없다"며 빼고 지침에 넣으라고 결정. 평균 참여 37초(GA4)라 카드로 바로 판단하게 함. 검색용 문장은 meta description으로 옮김 |
| 원색 팔레트 CSS 비활성화 및 `@layer base` 줄바꿈(2026-11-06) | 1~6단계 디자인 개편 완료. `app/globals.css`의 `@theme`에서 `--color-*: initial`로 Tailwind 기본 색을 꺼 원색 class 실수를 차단. 전역 요소 스타일(`text-wrap-style`)은 `@layer base`에 두어 `truncate`·`whitespace-nowrap` 유틸리티가 이기게 함(축약형 `text-wrap`은 줄바꿈 여부까지 덮어 쓰지 않음) |

## 코드 규칙 (2026-11-06)

현재 코드가 지키는 패턴을 세고(`app/`, `components/`, `features/`, `lib/`, 커밋 `49abb5a`), 공식 문서와 대조한 뒤 사용자가 채팅 선택지로 골랐습니다.
규칙 본문: 루트와 폴더별 `AGENTS.md`. `N/`는 설치된 Next.js 16.4.5 문서 `node_modules/next/dist/docs/01-app/`입니다.

### 현재 코드가 이미 지키던 규칙 (일괄 채택)

| 규칙 | 측정 | 공식 근거 |
| --- | --- | --- |
| `function` 선언 | 261 : 화살표 8 | [Google TS 가이드](https://google.github.io/styleguide/tsguide.html) "named function은 function 선언" |
| named export, `app/` 예외 | `app/` 밖 default 0 | Google(default export 금지), `N/03-api-reference/03-file-conventions/page.md` |
| barrel 파일 없음 | 0 | Vercel `vercel-react-best-practices` `bundle-barrel-imports` |
| kebab-case 파일, `@/` import, 큰따옴표 | 100%, 350 : 0, 100% | 공식 기본값과 다름(Google은 snake_case·상대경로·작은따옴표). 이미 통일되어 있어 저장소의 선택으로 유지 |
| `enum` 금지 | 0 | TS 핸드북 Enums, TS 5.8 `erasableSyntaxOnly` |
| `any`·`@ts-ignore`·`eslint-disable` 금지 | 0 | typescript-eslint `recommended` |
| 외부 입력 zod 검증 | 모든 action·route | [Zod](https://zod.dev/basics), `N/02-guides/data-security.md` |
| `cond && <X />`, 왼쪽은 boolean | 25 : `: null` 4 | react.dev conditional rendering(숫자 0 주의) |
| `"use client"` 최소화, `server-only`, 필요한 props만 | 28개 파일, 16개 | `N/01-getting-started/05-server-and-client-components.md`, `data-security.md` |
| `process.env`는 `lib/env*.ts`에서만 | 4곳 중 2곳 정리 필요 | `data-security.md` |
| Supabase client 세 종류의 쓰임, `getSession()` 금지 | 지킴 | [Supabase API keys](https://supabase.com/docs/guides/api/api-keys), [Next.js 서버 인증](https://supabase.com/docs/guides/auth/server-side/nextjs) |
| action 순서(관리자·방문자), 페이지마다 인가 | 지킴 | `N/02-guides/server-actions.md`, `authentication.md` |
| 캐시 단위와 `cache.ts`, `updateTag`·`revalidateTag(…, "max")` | 지킴 | `updateTag.md`, `revalidateTag.md`. 2026-11-24 당시 `cacheComponents` 위에서 `unstable_cache`(5분)를 유지했으나, **2026-12-08에 `cacheComponents`와 시간 기반 ISR을 제거하고 공개 페이지를 SSG + 무기한 `unstable_cache`(`revalidate: false`) + 관리자 저장 시 온디맨드 갱신(`updateTag` + `revalidatePath`)으로 전환**(달 넘김만 월 1회 크론) |
| `Asia/Seoul` helper, `now` 인자, 상태는 model에서 | 지킴, 15곳 | `N/02-guides/preventing-flash-before-hydration.md`, react.dev "components must be pure" |
| RLS `to` 역할과 `(select auth.uid())`, `security definer` + `search_path = ''`, execute 회수 | 지킴 | [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Database functions](https://supabase.com/docs/guides/database/functions) |
| 이름(handleX·onX, is·has, 단위 접미사, xxxAction·getXxx), 한국어 "왜" 주석 | 지킴 | react.dev Responding to Events, `N/02-guides/server-and-client-boundary.md` |

### 골라서 정한 규칙

| 규칙 | 선택 | 측정과 근거 |
| --- | --- | --- |
| 객체 타입 | `interface`로 전환 | 현재 `type` 73 : `interface` 0. TS 핸드북·Google·typescript-eslint 기본값이 `interface`. union·`z.infer`·Supabase 파생 타입은 `type`으로 남음 |
| props 타입 위치 | 시그니처 안, 페이지는 `PageProps<"/route">` | 시그니처 안 약 36 : `XxxProps` 7. `PageProps`는 Next.js 16 전역 helper(`page.md`) |
| 상수 이름 | 고정 설정값만 `UPPER_SNAKE_CASE` | UPPER 52 : camel 82. Google: CONSTANT_CASE는 바뀌지 않는 최상위 값에 "쓸 수 있음" |
| 예상한 실패 | throw하지 않고 반환값 | `N/01-getting-started/10-error-handling.md`. 버튼 action 21곳이 `throwActionError`로 throw하던 것을 `buttonActionFailed` 반환으로 바꿈. 관리자 화면이 "저장에 실패했습니다" 대신 실제 이유를 보여 줌 |
| RLS 정책 | 작업별로 나누고 `for all` 금지 | Supabase 권고. 기존 `for all` 정책 8개를 migration `20261106132943`에서 grant가 있는 작업별 정책 23개로 나눔(권한은 그대로, `08_admin_policies_per_command`로 확인) |
| lint 강제 | 추가 패키지 없이 가능한 규칙만 `eslint.config.mjs`에 추가 | 예외 없는 규칙은 문장보다 lint로 강제하라는 Claude Code best practices 권고. 켠 규칙: `consistent-type-definitions`(interface), `func-style`(function 선언, 타입 표기가 붙은 변수는 허용), enum 금지, `app/` 밖 default export 금지, 상대경로 import 금지(css 제외), `@ts-*` 주석 금지, `noInlineConfig`(eslint-disable 무시). 따옴표 규칙은 ESLint 9에서 deprecated라 켜지 않음. 켤 때 객체 `type` 33곳과 화살표 함수 선언 43곳을 고침. 의존 방향(`components`·`lib` → `app`·`features` 금지, `features` → `app` 금지, 다른 feature는 `model`만)도 `no-restricted-imports`로 추가(2026-11-06, 켤 때 위반 0곳) |
| 공식 skill | 성능은 Vercel `vercel-react-best-practices`를 링크로 참고 | Vercel 평가(2026-01): 항상 읽히는 문서가 skill보다 잘 지켜짐 → 꼭 지킬 규칙은 `AGENTS.md`에 |

## 코드 품질 점검 후속 (2026-11-07)

코드베이스 전체 점검(개인 메모 09) 뒤 사용자가 고칠 항목과 아래 규칙을 정했습니다.

| 규칙 | 선택 | 측정과 근거 |
| --- | --- | --- |
| JSX `&&` 왼쪽 | `react/jsx-no-leaked-render`로 강제(`validStrategies: coerce, ternary`) | 문장 규칙과 코드가 달랐음(왼쪽이 문자열·객체인 곳). 왼쪽에 숫자가 온 곳은 없어 실제 버그는 없었음. eslint-config-next에 이미 들어 있는 eslint-plugin-react 규칙이라 새 패키지 없음. 이 규칙은 타입을 몰라 boolean 변수도 `Boolean()`이나 비교식으로 써야 함. 켤 때 21곳 수정. 고르지 않은 대안: 문장을 "숫자만 금지"로 좁히기(lint로 강제 못 함), 타입 기반 `strict-boolean-expressions`(typed lint 설정이 필요하고 JSX 밖 조건문까지 바뀜) |
| `"use client"` 파일의 export | 컴포넌트·hook·타입만. `no-restricted-syntax`로 강제(소문자 이름의 함수·값과 UPPER_SNAKE_CASE 상수의 export·재export 금지, PascalCase·`useX`는 허용) | 운영 명소 수정 화면(`/admin/places/[id]`)이 열리지 않던 원인. 서버 컴포넌트 `place-form.tsx`가 `"use client"` 파일 `confirm-dialog.tsx`의 함수를 불렀고, 서버에서는 그 export가 "부르면 오류를 던지는 client reference"라 `Attempted to call getConfirmButtonClassName() from the server` 오류가 났음(로컬에서 main 코드로 재현). typecheck·lint·E2E 모두 놓쳤음(E2E는 작성 화면만 열었음). 새 패키지 없이 ESLint 기본 규칙의 선택자로 막음. 켤 때 걸린 곳 0곳 |
| 버튼 `danger` | 확인 창 안의 확정 버튼에만, 확인 창을 여는 "삭제"는 `secondary` | 확인 창이 따로 버튼 class를 가지고 있었음. 관리자 화면도 공통 helper·입력 스타일을 쓰게 바꿈(입력 글자 14px → 16px, 버튼 36~40px → 44px). 원본은 [.ai/design/components.md](../../.ai/design/components.md) |

### 아직 규칙에 맞추지 않은 코드

규칙 이전 코드는 리뷰에서 지적하지 않습니다. 리팩토링에서 맞출 곳입니다.

- `proxy.ts`의 `process.env` 직접 읽기. 값이 없으면 오류 대신 그냥 통과시키는 동작이라, `getPublicEnv()`(값이 없으면 throw)로 바꾸면 동작이 달라져 남겨 둠
- ~~원색 class가 남은 28개 파일(디자인 개편 4~6단계)~~ 다 바꿈. 2026-11-07 점검에서 원색 팔레트·흰색·검은색·임의 색 값 class 0곳.
  남은 임의 값은 grid 열 구성·화면 높이·safe-area 계산처럼 역할 토큰으로 바꿀 수 없는 배치 값

## GA4 측정 판단 (2026-11-18)

- **결정**: 방문자 행동을 추가하거나 바꾸는 작업에서 AI가 GA4 이벤트 필요 여부를 스스로 판단하고, 필요하면 함께 추가합니다. 규칙 본문은 [루트 AGENTS.md 작업 원칙](../../AGENTS.md#작업-원칙)에 있습니다.
- **이유**: 포스터 크게 보기를 만들 때 이벤트를 따로 묻기 전까지 빠져 있었음. 이 기능을 쓰는지가 포스터 여러 장 갤러리를 만들지 정하는 근거라 처음부터 필요했음(`poster_viewed`).
- **기준**: [analytics-events.md](../analytics-events.md)의 "정할 일이 없는 이벤트는 만들지 않는다"를 그대로 따릅니다. 이벤트 수가 늘수록 보고서를 읽기 어려워지므로, 수치를 보고 바꿀 결정이 있을 때만 만듭니다.
- **skill 대신 AGENTS.md에 둔 이유**: 위 "공식 skill" 행의 Vercel 평가처럼 항상 읽히는 문서가 skill보다 잘 지켜지고, Codex도 같은 원본을 읽습니다.

## 장소 데이터의 원본 (2026-11-22)

- **결정**: 출시한 뒤 장소(가볼만한 곳) 값의 원본은 운영 DB이고, 고치는 곳은 관리자 화면입니다. `data/activity-places.json`·`data/attractions.json`은 처음 넣을 때의 조사 기록이자 로컬 seed의 원본으로만 씁니다.
- **이유**: JSON을 원본으로 두면 문구 한 줄을 고칠 때 JSON·seed·migration·rollback 네 곳을 고쳐야 했고(척산족욕공원 안내 한 줄, 2026-11-21), 관리자 화면에서 고친 값은 JSON에 돌아오지 않아 원본이 둘이 됐습니다. 운영시간·요금처럼 시즌마다 바뀌는 값은 코드 배포 없이 바로 고치는 편이 맞습니다.
- **migration을 쓰는 경우**: 여러 장소를 한꺼번에 넣거나 고칠 때(고성·양양 첫 적재, 문구 말투 일괄 통일)만 씁니다. 이때는 JSON도 함께 고쳐 `pnpm places:check`(migration 결과와 seed 대조)가 통과하게 합니다. 운영 값이 관리자 수정으로 달라졌을 수 있으므로 update는 앞 값이 그대로일 때만 바꿉니다.
- **결과**: 로컬 seed는 운영과 조금씩 달라질 수 있습니다. 운영 값을 확인해야 하면 운영 DB를 읽기 전용으로 조회합니다(루트 AGENTS.md 운영 데이터).

## 로컬 DB는 버려도 되는 DB (2026-12-10)

- **결정**: 로컬 Supabase(Docker 한 벌)는 모든 worktree가 함께 쓰고, migration과 `seed.sql`로 언제든 다시 만드는 버려도 되는 DB로 봅니다. 검증하는 worktree에서 검증 직전에 `pnpm db:reset`합니다.
- **이유**: 다른 worktree가 reset하면 이 브랜치의 테이블이 사라집니다(홈 배너 작업 중 `home_banners`가 없어져 `db:test` 실패, 2026-12-09). worktree마다 `supabase/config.toml`의 `project_id`·포트를 나눠 따로 띄우는 방법도 있지만, 1인 개발에는 메모리와 설정 관리 부담이 더 큽니다.
- **예외**: 사용자가 로컬 서버에서 직접 데이터를 넣어 보는 중이면 reset 전에 묻습니다. E2E 준비로 reset해 사용자가 올린 배너가 지워진 일이 있었습니다(2026-12-09).
