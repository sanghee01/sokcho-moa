# 구조 지도

속초모아 코드가 어떻게 나뉘고 데이터가 어떻게 흐르는지 정리한 문서입니다. 코드와 실제 실행(로컬 Supabase, pgTAP, E2E)으로
확인한 사실만 적습니다. 코드를 바꾸면 이 문서도 함께 고칩니다.

## 한 문장 요약

공개 화면은 서버 컴포넌트가 **공개 행사 전체를 한 번 불러와 5분 캐시하고 메모리에서 거르며**, 쓰기는 **server action**이
맡습니다. 방문자 쓰기는 서버가 검증·요청 제한을 한 뒤 secret key client로, 관리자 쓰기는 로그인 세션 client로 하고
DB의 RLS·RPC가 다시 권한을 검사합니다.

### 같은 것을 부르는 이름

| 화면 | 코드·DB | 뜻 |
| --- | --- | --- |
| 가볼만한 곳 | `ActivityPlace`, `activity_category`, 라우트 `/places` | 분류(`activity_category`)가 있어 사이트에 보이는 장소. 예전 주석의 "즐길거리"와 같다 |
| 명소(관리자 화면) | 테이블 `places`, `Place` | 분류가 없는 장소까지 포함한 장소 전체. 분류가 없으면 사이트 어디에도 보이지 않는다 |
| 지도 핀 | `MapPin` = `VenueMapPin`(행사 장소) \| `PlaceMapPin`(가볼만한 곳) | `features/map/model/map-pins.ts` |

`places`의 `category`는 수집할 때의 자유 글(예: "공원")이고, 사이트에서 거르는 분류는 `activity_category`다.

---

## 폴더

```text
app/                 URL과 1:1. 데이터 함수 호출 + feature 컴포넌트 조립. 전역 헤더·푸터는 layout.tsx
  admin/_components/ 관리자 shell, 대시보드 탭(행사·재수집 제외·제보·의견·명소·공지·배너)마다 자기 데이터를 조회하는 서버 컴포넌트
features/
  events/            행사 탐색·상세·관리 (model, queries, cache, mappers, seo, components, admin/)
    model/           event.ts(타입), event-state.ts(진행·신청 상태), event-list.ts(필터·정렬),
                     review-status.ts, taxonomy.ts, location.ts(지도 링크, 가볼만한 곳 근처 행사), venue.ts(장소 사전으로 빈 주소 채우기), badges.ts, format.ts
    components/      카드·이미지·상태 배지처럼 목록과 상세가 함께 쓰는 부품
      browse/        목록 화면(검색·정렬·분야 탭·홈 배너 노출 여부)
      detail/        상세 화면(정보 목록·하단 버튼·공유·조회수 기록)
    admin/           관리자 queries·actions·components·schemas(행사 폼 검증)
      image/         포스터 업로드·외부 이미지 가져오기·최적화·Storage 저장
      candidate/     수집 후보 JSON 검증(schema)·가져오기 action·저장 payload
  map/               지도 탭: model/map-pins.ts(행사 장소별 묶기, 가볼만한 곳 핀, 레이어·분야 필터, 첫 보기 기준 핀), model/map-label-layout.ts,
                     components/(네이버 지도 SDK·마커·장소 카드·분야 칩, map-view.tsx·map-screen.tsx). 다른 feature는 model만 import한다(2026-11-22 features/events에서 옮김)
  places/            장소: "가볼만한 곳"(명소 + 즐길거리) 목록·상세·지도 카드 (model, queries, cache, mappers, seo, components, admin/)
    model/           place.ts(타입), activity.ts(즐길거리 분류·조건 태그·운영 상태, 목록 선택·정렬, 확인일 표기),
                     place-photo.ts(사진 고르기: 출처 문구가 없는 사진은 싣지 않음, 정적·Storage 썸네일 이름 규칙)
                     region.ts(지역: 속초·고성·양양. 주소의 시·군으로 정하고 진부령미술관만 고성으로 묶음, 목록 기본은 속초)
    admin/           관리자 queries·actions·components·schemas, image/(대표 사진 업로드·3:2 WebP 최적화·240×240 썸네일·Storage 저장)
  blog/              블로그(2026-12-09). 글 원본은 content/blog/*.md. model/(frontmatter 검증 post.ts, 마크다운 부분집합 markdown.ts),
                     posts.ts(빌드 때 파일 읽기), model/link-categories.ts(본문 링크의 행사·장소 분야 표), seo.ts(metadata·BlogPosting·RSS·IndexNow 주소), components/(목록·본문). 쓰는 법은 docs/blog-writing.md
  banners/           홈 위쪽 이미지 배너 (model, queries, cache, mappers, components, admin/). admin/image/는 2:1·4:1 비율 확인(맞으면 정확히 맞추고 다르면 자르지 않음)·WebP 최적화·Storage 저장(2026-12-09)
  notices/           공지·업데이트와 상단 공지 띠 (model, queries, cache, mappers, components, admin/)
  reports/           방문자 행사 제보 (schemas, actions, components, admin/)
  feedback/          방문자 서비스 의견 (schemas, actions, components, admin/)
  auth/              관리자 로그인·로그아웃
components/          여러 feature가 쓰는 UI (ui/, layout/, admin/, analytics/)
lib/                 도메인을 모르는 인프라
  supabase/          client 세 종류 + 생성 타입(database.types.ts)
  auth/admin.ts      requireAdmin(관리자 확인)
  env.ts, env.server.ts  공개·서버 환경 변수 검증
  public-submission.ts, rate-limit.ts  방문자 제출 관문과 요청 제한
  action-state.ts, form-data.ts        action 반환 형태와 폼 값 helper
  seoul-time.ts      Asia/Seoul 날짜 계산의 원본(날짜 경계, 관리자 입력 시각 변환)
  map.ts             거리 계산, 네이버 지도 링크(행사·명소가 함께 씀)
  seo/, analytics/   사이트 전체 SEO·GA4
data/                처음 넣을 때의 확인된 조사 데이터(출시 뒤 장소 값의 원본은 운영 DB·관리자 화면, docs/decisions/conventions.md 2026-11-22): attractions.json(명소 수집·검증 결과), activity-places.json(즐길거리 값과 즐길거리로 새로 넣은 장소),
                     venues.json(시설 이름→공식 주소·지도 좌표 장소 사전). 두 장소 파일은 scripts/generate-place-assets.mjs가 합쳐 로컬 seed를 만든다.
                     `pnpm places:check`는 seed가 최신인지와, migration을 차례로 적용한 장소(운영에 가는 값)가 seed와 같은지(scripts/check-place-migrations.mjs)를 함께 본다
content/blog/        블로그 글 마크다운(오너가 PR로 검수, 머지·배포 = 발행). 확인용 글은 tests/e2e/fixtures/blog/(로컬 주소 빌드에서만 읽음)
supabase/            migrations, seed.sql, tests/database(pgTAP), rollbacks(migration마다 같은 이름), config.toml
public/              brand/(헤더 로고 wordmark.webp, 기본 포스터 default-event-poster.svg), icons/(홈 화면 아이콘), sample-events/(시드 이미지),
                     places/(즐길거리 장소 사진 <slug>.webp와 목록 썸네일 <slug>-thumb.webp. 공개 라이선스 사진과 공식 누리집 사진이고, 출처·원본 주소는 data/activity-places.json의 imageProvenance에 남긴다).
                     icon.jpeg(검색엔진 로고)와 검색엔진 소유 확인 html은 URL이 외부에 알려져 있어 루트에 둔다
tests/               unit/(Vitest), e2e/(Playwright, 로컬 Supabase)
proxy.ts             없는 토픽 404, /months·/calendar·예전 검색 주소(?q=) 리다이렉트, 관리자 세션 갱신
scripts/             장소 seed 생성·점검, 이미지 처리, blog-indexnow.ts(블로그 발행 뒤 IndexNow 수동 전송, pnpm blog:indexnow), agent-guard.mjs(AI 도구 hook이 운영 DB 명령·비밀값 파일·커밋된 migration 수정을 실행 전에 막는 규칙)
.claude/, .codex/,   AI 도구별 hook 연결 설정(Antigravity는 .agents/). 지침 원본은 AGENTS.md이고,
.cursor/, .agents/   각 도구의 hook은 scripts/agent-guard.mjs를 부르기만 함
.ai/                 화면 명세(DESIGN.md), 리뷰 정책(review/). AI 작업 규칙은 루트·폴더별 AGENTS.md
```

의존 방향은 `app → features → components, lib` 한 방향입니다. feature끼리는 다른 feature의 `model`(타입·순수 함수)만
import합니다. 이 규칙은 `pnpm lint`가 강제합니다(`eslint.config.mjs`의 `no-restricted-imports`).

---

## 라우트

렌더링: 정적(빌드 때 생성 + 관리자 저장 시 온디맨드 갱신) / 동적(요청마다 생성). `pnpm build` 출력 기준입니다.
2026-12-08에 `cacheComponents`와 5분 시간 기반 ISR을 제거하고, 공개 페이지를 **SSG + 온디맨드 갱신**(`unstable_cache` `revalidate: false`)으로 전환했습니다. 사이트맵과 월별 페이지의 달 넘김은 매월 1일 09:00 KST 크론이 갱신합니다.
현재 시각(`new Date()`)이나 URL 조건(`?status=closed`, `?sort=views`)에 따라 바뀌는 상태·필터는 정적 HTML(초기 SEO 콘텐츠 유지) 위에서 브라우저(`lib/use-current-time.ts`)가 즉시 보정합니다.

| 경로 | 렌더링 | 조립하는 것 |
| --- | --- | --- |
| `/` | 정적(SSG + 온디맨드) | `features/events/components/browse/event-browse-page` + `EventBrowseLive`(탭·정렬·시각 CSR). 예전 `/?q=`·`/?category=`는 `proxy.ts`가 308 리다이렉트 |
| `/topics/[topic]` | 정적(SSG + 온디맨드, 6개 미리 생성) | 위와 같음. 카테고리 SEO 페이지 6개. `dynamicParams = false` 및 `proxy.ts`가 없는 토픽 404 |
| (공통 틀) `app/(event-browse)/layout.tsx` | - | `/`와 `/topics/[topic]`이 함께 쓰는 분야 탭·홈 배너(`features/banners`, 공개한 관리자 배너를 최근 공개순으로, 홈에서만 보임). 탭을 바꿔도 다시 그리지 않음. 배너 저장 시 `public-home-banners` tag와 `/`를 온디맨드 갱신(2026-12-09) |
| `/events/[slug]` | 정적(SSG + 온디맨드, 공개 행사 전부 미리 생성) | 행사 상세, 관련 행사. 상태 배지·신청 상태는 브라우저 현재 시각으로 보정 |
| `/months` | 동적 | 행사 목록 상태 탭 "월별"의 목적지. 요청한 때의 이번 달 `/months/YYYY-MM`으로 307 redirect(`proxy.ts`) |
| `/months/[month]` | 정적(SSG + 온디맨드), 이번 달·다음 달 미리 생성 | 월별 행사(`features/events/components/month`, `features/events/model/event-month.ts`). 달 넘김은 매월 1일 크론이 갱신하고, 진행·종료 구역은 브라우저 현재 시각으로 보정. 지난 달은 행사가 있을 때만 열고 다다음 달부터 404 |
| `/months/[month]/[category]` | 위와 같음, 이번 달·다음 달 × 6분야 미리 생성 | 그 달의 한 분야(헤더 분야 탭). 행사가 없으면 `noindex`. 조회는 `features/events/month-page.ts`를 두 route가 함께 씀 |
| `/places` | 정적(SSG + 온디맨드) | 즐길거리 목록(`features/places/components/activity-list-page`, `features/places/model/activity.ts`). 지역 select는 `?region=goseong|yangyang|all`(없으면 속초)이고, 모든 지역을 그린 뒤 브라우저가 고른 지역만 남긴다(`features/places/model/region.ts`, `globals.css`의 `data-region-scope`, 2026-11-22). 장소가 없으면 `noindex` |
| `/places/category/[category]` | 위와 같음, 장소가 있는 분류만 미리 생성 | 한 분류의 목록(지역 select 같음). 모르는 분류와 장소가 없는 분류는 404 |
| (공통 틀) `app/places/(list)/layout.tsx` | - | `/places`와 `/places/category/[category]`가 함께 쓰는 지역 select·분류 칩 줄과 `main`(`features/places/components/activity-list-layout.tsx`). 분류를 바꿔도 칩 줄을 다시 그리지 않음(2026-11-24). 상세 `/places/[slug]`는 이 틀 밖 |
| `/places/[slug]` | 위와 같음, 즐길거리 장소 전부 미리 생성 | 즐길거리 상세: 핵심 정보(주소 아래 지도 링크), 하단 행동 바, 확인일, 운영 안내(`PlaceStatusNote`가 기한 지난 안내를 브라우저에서 숨김), 근처 행사(300m 안), 같은 분류의 다른 곳. 분류가 없는 장소는 404 |
| `/blog`, `/blog/[slug]` | 정적(SSG만, 배포 때 생성), 글 전부 미리 생성 | 블로그 목록·글(`features/blog`). 원본이 저장소 파일이라 온디맨드 갱신도 없다. `dynamicParams = false`라 없는 slug는 404. 본문의 행사·장소 링크 분야는 빌드 때 공개 행사·장소에서 찾되, 캐시 tag 없는 같은 공개 조회(`fetchPublicEvents`·`fetchPublicPlaces`)를 써서 행사·장소 저장이 글을 무효화하지 않는다(링크 상태는 다음 배포 때 바뀜). 루트 layout의 공지 띠 때문에 `public-notices` tag는 다른 페이지처럼 붙는다 |
| `/notices`, `/notices/[id]` | 정적(SSG + 온디맨드, 공개한 공지 전부 미리 생성) | 공지·업데이트 목록과 글 페이지(`features/notices`). 공개하지 않은 글과 uuid가 아닌 주소는 404 |
| (공통 틀) 공지 띠 | - | `app/layout.tsx`의 `NoticeBanner`가 공개한 지 14일이 지나지 않은 가장 최근 공지 하나를 헤더 아래에 보인다. 공지 저장 시 온디맨드 갱신하고, 닫은 글과 14일 기한 만료는 inline script가 첫 그리기 전에 숨겨 다른 정적 페이지를 오염시키지 않는다(2026-12-08) |
| `/map` | 정적(SSG + 온디맨드) | 지도 탭(`features/map/components`, `features/map/model/map-pins.ts`). 서버가 행사·장소 핀과 카드를 정적으로 만들고, 브라우저가 네이버 지도 SDK를 불러 핀·칩을 그리며 현재 시각으로 종료된 행사 핀을 제외한다(2026-12-08) |
| `/search` | 동적(`searchParams`) | 통합 검색. 행사(`filterEvents`의 검색어)와 가볼만한 곳(`searchActivityPlaces`)을 함께 찾고 `?type=events|places`로 좁힌다. 가볼만한 곳 범위는 `?region=`으로 지역까지 좁힌다. 검색어가 없으면 최근 검색어(브라우저 localStorage, `components/layout/recent-search-list.tsx`). `noindex` |
| (공통 틀) 주요 메뉴 | - | `components/layout/site-navigation.tsx`: 모바일 하단 탭과 md 이상 헤더 가로 메뉴(행사 · 가볼만한 곳 · 지도 · 블로그). 헤더 검색·공지·문의는 `site-header-actions.tsx`. 행사 분야 탭(`features/events/components/browse/category-navigation.tsx`)은 행사 목록·월별 페이지 위쪽에, "진행중 · 마감 · 월별" 탭(`event-view-tabs.tsx`)은 그 아래 결과 줄에 있다 |
| `/calendar` | 동적 | 목록으로 redirect만(캘린더는 삭제, 옛 북마크 보호) |
| `/contact` | 정적 | 문의. 헤더 "문의"의 목적지로, 행사 제보(`/report`)·의견 보내기(`/feedback`)·카카오톡 오픈채팅을 고른다. `noindex` |
| `/report`, `/feedback` | 정적 | 방문자 제보·의견 폼 |
| `/privacy` | 정적 | 개인정보 처리방침(GA 사용, 쿠키 거부 방법, 보호책임자) |
| `/admin/**` | 동적(쿠키) | 모든 페이지가 `requireAdmin()`으로 시작 |
| `POST /api/events/[slug]/view` | 동적 | 요청 제한(IP·행사별 10분 10회) 뒤 service_role로 조회수 +1 RPC |
| `GET /api/cron/month-boundary` | 동적 | 매월 1일 00:00 UTC(09:00 KST). `CRON_SECRET`이 맞을 때만 사이트맵과 월 페이지를 온디맨드 갱신(`features/events/cache.ts`) |
| `/sitemap.xml` | 정적(SSG + 온디맨드) | 검색엔진용. 행사 저장 시 갱신하고, 달 넘김은 매월 1일 크론이 갱신 |
| `/rss.xml` | 정적(`force-static`) + 온디맨드 | 최근 공개 행사 50개와 블로그 글 전부의 RSS 2.0(`features/events/rss.ts`, 블로그 항목은 `features/blog/seo.ts`). 네이버 서치어드바이저 제출용, 홈 `<link rel="alternate">`로도 알림 |
| `/robots.txt`, `/indexnow-key.txt`, `/manifest.webmanifest` | 정적 | 검색엔진·PWA용 |

---

## 데이터 흐름

### 공개 조회

```mermaid
flowchart LR
  Page["app 페이지(서버 컴포넌트)"] --> Q["features/events/queries.ts<br/>getAllPublicEvents()"]
  Q --> Cache["unstable_cache 무기한(온디맨드)<br/>tag: public-events"]
  Cache --> Pub["lib/supabase/public.ts<br/>publishable key, 세션 없음 = anon"]
  Pub --> RLS["RLS: published 행만"]
  Q --> Map["mappers.ts: DB 행(생성 타입) → Event"]
  Page --> Model["features/events/model/event-list.ts<br/>filterEvents·sortEvents"]
```

- 행사 수가 적어 전체 목록 하나만 `revalidate: false`(무기한)로 캐시하고, 관리자가 저장할 때 `updateTag` + `revalidatePath`로만 무효화합니다(2026-12-08).
- 필터·정렬·시간 기반 상태 판별은 model 순수 함수로 메모리와 브라우저에서 수행합니다.

### 방문자 쓰기(제보·의견)

```mermaid
flowchart LR
  Form["폼(client)"] --> Action["features/reports|feedback/actions.ts"]
  Action --> Bot["숨김 필드 검사"] --> Zod["zod 검증"] --> Gate["lib/public-submission.ts<br/>secret key 설정 확인 → 요청 제한"]
  Gate --> Admin["lib/supabase/admin.ts<br/>service_role(RLS 우회)"] --> Insert["event_reports / site_feedback insert"]
```

- 방문자는 DB에 직접 쓸 수 없습니다(anon insert 권한 회수, pgTAP으로 확인). 서버만 저장하므로 검증·요청 제한이 방어선입니다.
- 요청 제한은 IP를 HMAC으로 바꿔 DB 카운터에 기록하고, 확인에 실패하면 거부합니다(fail closed).

### 관리자 쓰기

```mermaid
flowchart LR
  AF["관리자 폼·버튼"] --> AA["features/*/admin/actions.ts"]
  AA --> Req["requireAdmin()"] --> V["zod 검증"] --> S["lib/supabase/server.ts<br/>쿠키 세션 = authenticated"]
  S --> RPC["RPC(security definer + is_admin 검사)<br/>create/update_event_with_source, delete_event_and_exclude"]
  RPC --> Exp["features/events/cache.ts<br/>expirePublicEvents(): updateTag + revalidatePath"]
  Exp --> Idx["응답 뒤(after) IndexNow 알림"]
```

- 행사 저장은 행사·회차·출처를 RPC 하나로 처리합니다. 행사 삭제는 DB가 직접 delete를 막아 RPC로만 되고, 재수집 제외 기록을 남깁니다.
- 저장 직후 캐시는 `updateTag`로 즉시 만료합니다(이전 `revalidateTag(…, "max")`는 저장한 사람에게 옛 값을 먼저 보여 줬음).
- IndexNow(네이버에 바뀐 주소 알림)는 공개된 행사와, 공개 + 가볼만한 곳 분류가 있는 장소를 저장할 때 보냅니다(장소는 2026-11-30부터, `features/places/cache.ts`의 `placeIndexNowPaths`).
  블로그 글은 저장 시점이 없어 배포가 끝난 뒤 `pnpm blog:indexnow <slug>`로 손으로 보냅니다(2026-12-09 오너 결정, [blog-writing.md](blog-writing.md)).

### Supabase client 세 종류

| 파일 | 키 | DB 역할 | 쓰는 곳 |
| --- | --- | --- | --- |
| `lib/supabase/public.ts` | publishable, 세션 없음 | `anon` | 캐시되는 공개 조회 |
| `lib/supabase/server.ts` | publishable + 쿠키 | 로그인 시 `authenticated` | 관리자 조회·쓰기, 로그인 |
| `lib/supabase/admin.ts` | secret | `service_role`(RLS 우회) | 방문자 제보·의견 저장, 조회수, 요청 제한 |

세 파일 모두 `server-only`이고 `Database` 생성 타입을 씁니다. 브라우저는 Supabase를 직접 부르지 않습니다.

---

## 테이블과 권한

pgTAP(`supabase/tests/database/`)으로 실제 권한을 확인했습니다. 정의는 `supabase/migrations/`가 원본입니다.

| table | 방문자(anon) | 관리자 | 확인한 방법 |
| --- | --- | --- | --- |
| `events` | 공개 행만 읽기. 쓰기는 권한 오류(42501) | 읽기·추가·수정. **직접 delete 불가**(RPC만) | `01_public_access`, `03_event_admin_rpc`, `08_admin_policies_per_command` |
| `event_sources`, `event_occurrences`, `places` | 공개 행사·공개 명소에 딸린 행만 읽기 | 읽기·추가·수정·삭제 | `01_public_access`, `08_admin_policies_per_command` |
| `notices` | 공개한 글만 읽기. 쓰기는 권한 오류(42501) | 읽기·추가·수정·삭제 | `09_notices_and_place_activity` |
| `home_banners` | 공개한 배너만 읽기. 쓰기는 권한 오류(42501) | 읽기·추가·수정·삭제 | `11_home_banners` |
| `event_reports`, `site_feedback` | 직접 쓰기 불가(권한 오류), 조회는 0행 | 읽기·상태 변경·삭제 | `01_public_access`, `07_api_role_grants`, `08_admin_policies_per_command` |
| `admin_users` | 접근 불가 | 접근 불가(`is_admin()` RPC로만 확인) | `07_api_role_grants` |
| `public_submission_rate_limits`(private) | 함수 실행 불가 | 함수 실행 불가(서버만) | `02_rate_limit` |
| `event_deletion_*` | 없음 | 읽기만(쓰기는 RPC) | `03_event_admin_rpc` |

Supabase는 table 권한(grant)을 기본으로 넓게 줍니다. migration `20261106084625`가 anon의 쓰기 grant와 새 함수의 기본 실행 권한을
회수해서, 방문자 쓰기는 RLS에 닿기 전에 권한 오류(42501)가 납니다. 관리자(authenticated)의 쓰기와 select는 grant가 있고 RLS가 막으므로,
막힌 경우 오류 대신 "0행"이 됩니다. 그래서 관리자 action은 바뀐 행이 있는지 확인합니다.
관리자 정책은 작업(select·insert·update·delete)별로 나뉘어 있고, grant가 있는 작업에만 있습니다(migration `20261106132943`).
`event-images` bucket은 공개 URL로 누구나 볼 수 있지만, 목록 조회(list)는 관리자만 할 수 있습니다.
관리자가 포스터를 올리면 원본(`events/<id>.webp`, 최대 1600px) 옆에 지도 핀용 썸네일(`events/<id>-thumb.webp`, 폭 240px)도 저장합니다. 이름 규칙은 `features/events/model/event-image-thumbnail.ts`에 있습니다.
관리자가 장소 사진을 올리면 같은 `event-images` bucket 안에 상세용(`places/<id>.webp`, 3:2 최대 1200×800px)과 목록 썸네일(`places/<id>-thumb.webp`, 240×240px)을 함께 저장합니다. 이름 규칙은 `features/places/model/place-photo.ts`에 있습니다.
홈 배너 이미지는 같은 bucket의 `banners/<uuid>.webp`(모바일 2:1 최대 1600px, PC 4:1 최대 2400px)입니다. 두 장 합쳐 server action 본문 한도(4MB)를 넘지 않게 한 장씩 먼저 올리고, 저장·삭제 때 어느 배너도 쓰지 않는 파일을 지웁니다(`features/banners/admin/image/storage.ts`).

---

## 테스트

| 층 | 도구 | 무엇을 보장하나 | 실행 |
| --- | --- | --- | --- |
| 도메인 규칙·action 분기 | Vitest(`tests/unit`) | 상태 계산, 필터·정렬, URL 정규화, 방문자 제출 순서 | `pnpm test` |
| DB 권한·RPC | pgTAP(`supabase/tests/database`) | RLS·grant, 관리자 RPC, 요청 제한, 재수집 제외 | `pnpm db:test` |
| 사용자 흐름 | Playwright(`tests/e2e`) | production build + 로컬 Supabase seed로 공개 화면·제보·관리자 화면 | `pnpm test:e2e` |

E2E는 로컬 Supabase 주소가 아니면 시작하지 않습니다(`tests/e2e/local-supabase.ts`).
