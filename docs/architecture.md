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
  admin/_components/ 관리자 shell, 대시보드 탭(행사·재수집 제외·제보·의견·명소·공지)마다 자기 데이터를 조회하는 서버 컴포넌트
features/
  events/            행사 탐색·상세·관리 (model, queries, cache, mappers, seo, components, admin/)
    model/           event.ts(타입), event-state.ts(진행·신청 상태), event-list.ts(필터·정렬·인기 행사),
                     review-status.ts, taxonomy.ts, location.ts(지도 링크, 가볼만한 곳 근처 행사), venue.ts(장소 사전으로 빈 주소 채우기), badges.ts, format.ts
    components/      카드·이미지·상태 배지처럼 목록과 상세가 함께 쓰는 부품
      browse/        목록 화면(검색·정렬·분야 탭·인기 배너)
      detail/        상세 화면(정보 목록·하단 버튼·공유·조회수 기록)
    admin/           관리자 queries·actions·components·schemas(행사 폼 검증)
      image/         포스터 업로드·외부 이미지 가져오기·최적화·Storage 저장
      candidate/     수집 후보 JSON 검증(schema)·가져오기 action·저장 payload
  map/               지도 탭: model/map-pins.ts(행사 장소별 묶기, 가볼만한 곳 핀, 레이어·분야 필터, 첫 보기 기준 핀), model/map-label-layout.ts,
                     components/(네이버 지도 SDK·마커·장소 카드·분야 칩, map-view.tsx·map-screen.tsx). 다른 feature는 model만 import한다(2026-11-22 features/events에서 옮김)
  places/            장소: "가볼만한 곳"(명소 + 즐길거리) 목록·상세·지도 카드 (model, queries, cache, mappers, seo, components, admin/)
    model/           place.ts(타입), activity.ts(즐길거리 분류·조건 태그·운영 상태, 목록 선택·정렬, 확인일 표기),
                     place-photo.ts(사진 고르기: 출처 문구가 없는 사진은 싣지 않음, 썸네일 이름 규칙)
                     region.ts(지역: 속초·고성·양양. 주소의 시·군으로 정하고 진부령미술관만 고성으로 묶음, 목록 기본은 속초)
  notices/           공지·업데이트와 상단 공지 띠 (model, queries, cache, mappers, components, admin/)
  reports/           방문자 행사 제보 (schemas, actions, components, admin/)
  feedback/          방문자 서비스 의견 (schemas, actions, components, admin/)
  auth/              관리자 로그인·로그아웃, 방문자 카카오·구글 로그인·로그아웃·닉네임(model, schemas, actions, oauth-callback)
  saved/             방문자의 저장(장소·행사): 저장·해제 action, 저장한 id 조회, 상세의 저장 버튼 (model, schemas, queries, actions, components)
components/          여러 feature가 쓰는 UI (ui/, layout/, admin/, analytics/)
lib/                 도메인을 모르는 인프라
  supabase/          client 세 종류 + 생성 타입(database.types.ts)
  auth/admin.ts      requireAdmin(관리자 확인)
  auth/user.ts       getVisitorIdentity(로그인한 방문자 확인, getClaims)
  env.ts, env.server.ts  공개·서버 환경 변수 검증
  public-submission.ts, rate-limit.ts  방문자 제출 관문과 요청 제한
  action-state.ts, form-data.ts        action 반환 형태와 폼 값 helper
  seoul-time.ts      Asia/Seoul 날짜 계산의 원본(날짜 경계, 관리자 입력 시각 변환)
  map.ts             거리 계산, 네이버 지도 링크(행사·명소가 함께 씀)
  seo/, analytics/   사이트 전체 SEO·GA4
data/                처음 넣을 때의 확인된 조사 데이터(출시 뒤 장소 값의 원본은 운영 DB·관리자 화면, docs/decisions/conventions.md 2026-11-22): attractions.json(명소 수집·검증 결과), activity-places.json(즐길거리 값과 즐길거리로 새로 넣은 장소),
                     venues.json(시설 이름→공식 주소·지도 좌표 장소 사전). 두 장소 파일은 scripts/generate-place-assets.mjs가 합쳐 로컬 seed를 만든다.
                     `pnpm places:check`는 seed가 최신인지와, migration을 차례로 적용한 장소(운영에 가는 값)가 seed와 같은지(scripts/check-place-migrations.mjs)를 함께 본다
supabase/            migrations, seed.sql, tests/database(pgTAP), rollbacks(migration마다 같은 이름), config.toml
public/              brand/(헤더 로고 wordmark.webp, 기본 포스터 default-event-poster.svg), icons/(홈 화면 아이콘), sample-events/(시드 이미지),
                     places/(즐길거리 장소 사진 <slug>.webp와 목록 썸네일 <slug>-thumb.webp. 공개 라이선스 사진과 공식 누리집 사진이고, 출처·원본 주소는 data/activity-places.json의 imageProvenance에 남긴다).
                     icon.jpeg(검색엔진 로고)와 검색엔진 소유 확인 html은 URL이 외부에 알려져 있어 루트에 둔다
tests/               unit/(Vitest), e2e/(Playwright, 로컬 Supabase)
proxy.ts             없는 토픽 404, /months·/calendar·예전 검색 주소(?q=) 리다이렉트, 관리자(/admin)·방문자 개인 화면(/my) 세션 갱신
scripts/             장소 seed 생성·점검, 이미지 처리, agent-guard.mjs(AI 도구 hook이 운영 DB 명령·비밀값 파일·커밋된 migration 수정을 실행 전에 막는 규칙)
.claude/, .codex/,   AI 도구별 hook 연결 설정(Antigravity는 .agents/). 지침 원본은 AGENTS.md이고,
.cursor/, .agents/   각 도구의 hook은 scripts/agent-guard.mjs를 부르기만 함
.ai/                 화면 명세(DESIGN.md), 리뷰 정책(review/). AI 작업 규칙은 루트·폴더별 AGENTS.md
```

의존 방향은 `app → features → components, lib` 한 방향입니다. feature끼리는 다른 feature의 `model`(타입·순수 함수)만
import합니다. 이 규칙은 `pnpm lint`가 강제합니다(`eslint.config.mjs`의 `no-restricted-imports`).

---

## 라우트

렌더링: 정적(빌드 때 생성) / ISR(정적으로 만들고 일정 시간마다 다시 생성) / 동적(요청마다 생성). `pnpm build` 출력 기준입니다.
2026-11-24부터 `cacheComponents`를 켰습니다. 다시 만드는 주기는 `revalidate` 대신, 지금 시각을 쓰는 본문의 `"use cache"`·`cacheLife(PUBLIC_PAGE_CACHE_LIFE)`(`lib/public-cache-life.ts`, 5분)와 공개 조회 캐시(`unstable_cache` 5분)가 정합니다.
떠난 화면은 React `<Activity>`로 숨겨 두었다가(최근 3개) 돌아오면 그대로 다시 보여, 상세에서 목록으로 돌아와도 목록을 새로 그리지 않습니다. 본문은 Suspense로 미루지 않고 다 그린 HTML을 보냅니다(루트 layout의 `instant = false`, `app/AGENTS.md`).

| 경로 | 렌더링 | 조립하는 것 |
| --- | --- | --- |
| `/` | 동적(`searchParams`) | `features/events/components/browse/event-browse-page` + `getAllPublicEvents` |
| `/topics/[topic]` | 동적 | 위와 같음. 카테고리 SEO 페이지 6개. 없는 토픽은 `proxy.ts`가 404 |
| (공통 틀) `app/(event-browse)/layout.tsx` | - | `/`와 `/topics/[topic]`이 함께 쓰는 보기 전환·분야 탭·배너(많이 보는 행사). 탭을 바꿔도 다시 그리지 않음 |
| `/events/[slug]` | ISR 5분, 공개 행사 전부 미리 생성 | 행사 상세, 관련 행사. 주변 명소 구역은 2026-11-21에 뺐다 |
| `/months` | 동적 | 행사 목록 상태 탭 "월별"의 목적지. 요청한 때의 이번 달 `/months/YYYY-MM`으로 307 redirect(주소로 바로 열면 `proxy.ts`가 보냄. cacheComponents에서는 페이지의 redirect가 200 + 브라우저 이동이 되기 때문, 2026-11-24) |
| `/months/[month]` | ISR 5분, 이번 달·다음 달 미리 생성 | 월별 행사(`features/events/components/month`, `features/events/model/event-month.ts`). 지난 달은 행사가 있을 때만 열고 다다음 달부터 404 |
| `/months/[month]/[category]` | 위와 같음, 이번 달·다음 달 × 6분야 미리 생성 | 그 달의 한 분야(헤더 분야 탭). 행사가 없으면 `noindex`. 조회는 `features/events/month-page.ts`를 두 route가 함께 씀 |
| `/places` | ISR 5분(장소 데이터 캐시 5분을 따름) | 즐길거리 목록(`features/places/components/activity-list-page`, `features/places/model/activity.ts`). `places` 가운데 즐길거리 분류(`activity_category`)가 있고 운영을 끝내지 않은 곳만, 분류별로 묶어 보인다. 지역 select는 `?region=goseong|yangyang|all`(없으면 속초)이고, 페이지는 정적이라 모든 지역을 그린 뒤 브라우저가 고른 지역만 남긴다(`features/places/model/region.ts`, `globals.css`의 `data-region-scope`, 2026-11-22). 장소가 없으면 `noindex` |
| `/places/category/[category]` | 위와 같음, 장소가 있는 분류만 미리 생성 | 한 분류의 목록(지역 select 같음). 모르는 분류와 장소가 없는 분류는 404 |
| (공통 틀) `app/places/(list)/layout.tsx` | - | `/places`와 `/places/category/[category]`가 함께 쓰는 지역 select·분류 칩 줄과 `main`(`features/places/components/activity-list-layout.tsx`). 분류를 바꿔도 칩 줄을 다시 그리지 않음(2026-11-24). 상세 `/places/[slug]`는 이 틀 밖 |
| `/places/[slug]` | 위와 같음, 즐길거리 장소 전부 미리 생성 | 즐길거리 상세: 핵심 정보(주소 아래 지도 링크), 행사 상세와 같은 하단 행동 바(예매하기·공식 홈페이지 또는 길찾기·공유하기), 확인일, 근처에서 열리는 행사(`features/events/model/location.ts`의 `selectEventsNearPlace`, 300m 안), 같은 분류의 다른 곳. 분류가 없는 장소는 404 |
| `/notices`, `/notices/[id]` | ISR 5분, 공개한 공지 전부 미리 생성 | 공지·업데이트 목록과 글 페이지(`features/notices`). 공개하지 않은 글과 uuid가 아닌 주소는 404 |
| (공통 틀) 공지 띠 | - | `app/layout.tsx`의 `NoticeBanner`가 공개한 지 14일이 지나지 않은 가장 최근 공지 하나를 헤더 아래에 보인다. 공통 틀이 공지 캐시(5분)를 읽으므로 `/report`·`/feedback`·`/privacy`도 정적에서 ISR 5분으로 바뀌었다. 닫은 글은 브라우저(localStorage)에 적고 inline script가 첫 그리기 전에 숨긴다 |
| `/map` | ISR 5분(월별 페이지와 같은 방식) | 지도 탭(`features/map/components`, `features/map/model/map-pins.ts`). 서버가 행사를 장소별로 묶고 행사 카드를 그려 넘기고, 브라우저가 네이버 지도 SDK를 불러 핀·칩을 그린다. "가볼만한 곳" 레이어의 핀과 카드는 `app/map/page.tsx`가 `features/places`에서 만들어 넘긴다(feature끼리는 model만 import). 레이어·분야·장소는 주소의 `?layer=places`·`?category=`·`?place=`이고(지도는 지역으로 거르지 않고 예전 `?region=`은 무시, 첫 보기는 속초 핀에 맞춤, 2026-11-22), 지도 보기(가운데·확대 수준)는 기록 칸(history.state)에 남겨 상세에서 돌아오면 되살린다. 핀은 행사 장소(`venue`)와 가볼만한 곳(`place`)을 `kind`로 나눈 `MapPin`이다. 화면(`map-view.tsx`)은 지도 만들기(`use-naver-map.ts`)·마커(`use-map-markers.ts`)·마커 묶기(`use-map-marker-layout.ts`)·보기 계산(`map-camera.ts`)을 조립한다(2026-11-22) |
| `/search` | 동적(`searchParams`) | 통합 검색. 행사(`filterEvents`의 검색어)와 가볼만한 곳(`searchActivityPlaces`)을 함께 찾고 `?type=events|places`로 좁힌다. 가볼만한 곳 범위는 `?region=`으로 지역까지 좁힌다. 검색어가 없으면 최근 검색어(브라우저 localStorage, `components/layout/recent-search-list.tsx`). `noindex` |
| (공통 틀) 주요 메뉴 | - | `components/layout/site-navigation.tsx`: 모바일 하단 탭과 md 이상 헤더 가로 메뉴(행사 · 가볼만한 곳 · 지도). 헤더 검색·공지·문의는 `site-header-actions.tsx`. 행사 분야 탭(`features/events/components/browse/category-navigation.tsx`)은 행사 목록·월별 페이지 위쪽에, "진행중 · 마감 · 월별" 탭(`event-view-tabs.tsx`)은 그 아래 결과 줄에 있다 |
| `/calendar` | 동적 | 목록으로 redirect만(캘린더는 삭제, 옛 북마크 보호) |
| `/contact` | 정적 | 문의. 헤더 "문의"의 목적지로, 행사 제보(`/report`)·의견 보내기(`/feedback`)·카카오톡 오픈채팅을 고른다. `noindex` |
| `/report`, `/feedback` | 정적 | 방문자 제보·의견 폼 |
| `/privacy` | 정적 | 개인정보 처리방침(GA 사용, 쿠키 거부 방법, 보호책임자) |
| `/login` | 동적 | 방문자 로그인(카카오·구글 버튼). 쿠키를 읽어 이미 로그인했으면 보던 화면(`?next=`, 사이트 안 경로만)으로 보낸다. `noindex` |
| `/auth/callback` | route handler | 카카오·구글에서 돌아오는 주소. code를 세션 쿠키로 바꾸고, 프로필 행이 없으면(첫 로그인) 추천 닉네임으로 만든 뒤 보던 화면으로 보낸다. GA가 로그인·가입을 셀 수 있게 60초짜리 표시 쿠키(`auth-event`)를 남긴다. 화면 없음, `Cache-Control: private, no-store` |
| `/my/nickname` | 동적 | 닉네임 바꾸기(첫 로그인 때 자동 저장이 실패한 사람은 여기서 정한다). 로그인하지 않았으면 다른 주소로 보내지 않고 그 자리에 로그인 안내를 그린다. `noindex` |
| `/admin/**` | 동적(쿠키) | 모든 페이지가 `requireAdmin()`으로 시작 |
| `/my` | 동적 | MY: 저장한 행사(끝난 행사는 "지난 행사"로 아래에)와 저장한 곳. 저장한 id만 세션 client로 읽고 카드 내용은 공개 목록 캐시에서 고른다. 로그인하지 않았으면 그 자리에 로그인 안내. `noindex` |
| `GET /api/my/saved` | route handler | 내 상태(로그인 여부 + 저장한 장소·행사 id). 상세의 저장 버튼이 로그인 쿠키가 있을 때만 부른다. `Cache-Control: private, no-store`. 이 요청에서 세션 token도 갱신된다 |
| `POST /api/events/[slug]/view` | 동적 | 요청 제한(IP·행사별 10분 10회) 뒤 service_role로 조회수 +1 RPC |
| `/sitemap.xml` | ISR 5분(안에서 쓰는 데이터 캐시 5분을 따름) | 검색엔진용 |
| `/rss.xml` | sitemap과 같음 | 최근 공개 행사 50개 RSS 2.0(`features/events/rss.ts`). 네이버 서치어드바이저 제출용, 홈 `<link rel="alternate">`로도 알림 |
| `/robots.txt`, `/indexnow-key.txt`, `/manifest.webmanifest` | 정적 | 검색엔진·PWA용 |

---

## 데이터 흐름

### 공개 조회

```mermaid
flowchart LR
  Page["app 페이지(서버 컴포넌트)"] --> Q["features/events/queries.ts<br/>getAllPublicEvents()"]
  Q --> Cache["unstable_cache 5분<br/>tag: public-events"]
  Cache --> Pub["lib/supabase/public.ts<br/>publishable key, 세션 없음 = anon"]
  Pub --> RLS["RLS: published 행만"]
  Q --> Map["mappers.ts: DB 행(생성 타입) → Event"]
  Page --> Model["features/events/model/event-list.ts<br/>filterEvents·sortEvents·selectPopularEvents"]
```

- 행사 수가 적어 전체 목록 하나만 캐시하고 필터·정렬은 메모리에서 합니다. 조건별 캐시는 적중률만 떨어뜨립니다.
- `unstable_cache`는 Next.js 16에서 `use cache`로 대체 예정이지만, 배포를 넘어 유지되는 특성 때문에 유지합니다. `cacheComponents`를 켠 뒤에도 그대로 동작합니다(2026-11-24).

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

### 방문자 저장(로그인한 사람의 개인 상태)

```mermaid
flowchart LR
  D["상세 화면<br/>(모두에게 같은 캐시된 HTML)"] --> B["SaveButton<br/>빈 책갈피로 먼저 그림"]
  B -->|"로그인 쿠키가 있을 때만"| G["GET /api/my/saved<br/>private, no-store"]
  B -->|"누르면"| A["setSavedAction<br/>zod → getClaims → insert/delete"]
  G --> S["lib/supabase/server.ts<br/>쿠키 세션 + RLS(내 행만)"]
  A --> S
  M["/my (요청마다 그림)"] --> S
  M --> P["공개 목록 캐시<br/>(행사·장소 내용)"]
```

- 공개 페이지는 서버에서 쿠키를 읽지 않습니다. 개인 상태는 화면이 뜬 뒤 브라우저가 따로 받고, 로그인하지 않은 방문(대부분)에는 요청을 더하지 않습니다.
- 저장은 insert, 해제는 delete입니다. 중복 저장(23505)과 이미 해제된 것의 해제는 방문자가 바란 결과와 같아 성공으로 봅니다. `user_id`는 입력이 아니라 세션에서만 얻습니다.
- `/my`는 저장한 id만 개인 조회로 읽고, 카드에 쓰는 내용은 공개 목록 캐시에서 고릅니다. 그래서 비공개로 바뀐 행사·장소는 목록에서 빠집니다.
- 세션 token은 `/my`(proxy)와 route handler·action 요청에서 갱신됩니다. 공개 페이지에는 proxy를 돌리지 않습니다(2026-11-24 결정 유지).
- 탈퇴(`withdrawVisitorAction`, MY 맨 아래): `getUser`로 지금도 있는 계정인지 확인 → 관리자면 거부 → 카카오 계정이면 연결 끊기(`features/auth/kakao-unlink.ts`, `KAKAO_ADMIN_KEY`. 실패하면 멈춤) → `service_role`로 Auth 사용자 삭제(프로필·저장 행은 cascade) → 쿠키 삭제. 지우는 id는 세션에서만 얻습니다.

### Supabase client 세 종류

| 파일 | 키 | DB 역할 | 쓰는 곳 |
| --- | --- | --- | --- |
| `lib/supabase/public.ts` | publishable, 세션 없음 | `anon` | 캐시되는 공개 조회 |
| `lib/supabase/server.ts` | publishable + 쿠키 | 로그인 시 `authenticated` | 관리자 조회·쓰기, 로그인, 방문자 닉네임·저장 |
| `lib/supabase/admin.ts` | secret | `service_role`(RLS 우회) | 방문자 제보·의견 저장, 조회수, 요청 제한, 방문자 탈퇴(Auth 사용자 삭제) |

세 파일 모두 `server-only`이고 `Database` 생성 타입을 씁니다. 브라우저는 Supabase를 직접 부르지 않습니다.

---

## 테이블과 권한

pgTAP(`supabase/tests/database/`)으로 실제 권한을 확인했습니다. 정의는 `supabase/migrations/`가 원본입니다.

| table | 방문자(anon) | 관리자 | 확인한 방법 |
| --- | --- | --- | --- |
| `events` | 공개 행만 읽기. 쓰기는 권한 오류(42501) | 읽기·추가·수정. **직접 delete 불가**(RPC만) | `01_public_access`, `03_event_admin_rpc`, `08_admin_policies_per_command` |
| `event_sources`, `event_occurrences`, `places` | 공개 행사·공개 명소에 딸린 행만 읽기 | 읽기·추가·수정·삭제 | `01_public_access`, `08_admin_policies_per_command` |
| `notices` | 공개한 글만 읽기. 쓰기는 권한 오류(42501) | 읽기·추가·수정·삭제 | `09_notices_and_place_activity` |
| `event_reports`, `site_feedback` | 직접 쓰기 불가(권한 오류), 조회는 0행 | 읽기·상태 변경·삭제 | `01_public_access`, `07_api_role_grants`, `08_admin_policies_per_command` |
| `admin_users` | 접근 불가 | 접근 불가(`is_admin()` RPC로만 확인) | `07_api_role_grants` |
| `public_submission_rate_limits`(private) | 함수 실행 불가 | 함수 실행 불가(서버만) | `02_rate_limit` |
| `event_deletion_*` | 없음 | 읽기만(쓰기는 RPC) | `03_event_admin_rpc` |
| `profiles` | 접근 불가(권한 오류 42501) | 로그인한 본인 행만 읽기·추가·닉네임 수정. 삭제 불가(탈퇴 때 함께 삭제). 관리자도 남의 행은 0행 | `10_profiles_and_saved_items` |
| `saved_places`, `saved_events` | 접근 불가(권한 오류 42501) | 로그인한 본인 행만 읽기·추가·삭제. 수정 불가. 관리자도 남의 행은 0행 | `10_profiles_and_saved_items` |

`profiles`·`saved_*`는 방문자 계정용 table입니다(migration `20261201074637`). 방문자가 로그인하면 관리자와 같은 `authenticated` 역할이 되므로,
이 세 table의 조건은 `is_admin()`이 아니라 "내 행인가"(`auth.uid()`)이고, 쓰기 grant는 칸 단위입니다(`created_at`·`updated_at`은 DB가 채움).
관리자가 아닌 로그인 사용자가 기존 table·RPC·Storage에서 관리자 권한을 얻지 못하는 것은 `04_privilege_escalation`, `08_admin_policies_per_command`, `11_non_admin_authenticated`가 확인합니다.

Supabase는 table 권한(grant)을 기본으로 넓게 줍니다. migration `20261106084625`가 anon의 쓰기 grant와 새 함수의 기본 실행 권한을
회수해서, 방문자 쓰기는 RLS에 닿기 전에 권한 오류(42501)가 납니다. 관리자(authenticated)의 쓰기와 select는 grant가 있고 RLS가 막으므로,
막힌 경우 오류 대신 "0행"이 됩니다. 그래서 관리자 action은 바뀐 행이 있는지 확인합니다.
관리자 정책은 작업(select·insert·update·delete)별로 나뉘어 있고, grant가 있는 작업에만 있습니다(migration `20261106132943`).
`event-images` bucket은 공개 URL로 누구나 볼 수 있지만, 목록 조회(list)는 관리자만 할 수 있습니다.
관리자가 포스터를 올리면 원본(`events/<id>.webp`, 최대 1600px) 옆에 지도 핀용 썸네일(`events/<id>-thumb.webp`, 폭 240px)도 저장합니다. 이름 규칙은 `features/events/model/event-image-thumbnail.ts`에 있습니다.

---

## 테스트

| 층 | 도구 | 무엇을 보장하나 | 실행 |
| --- | --- | --- | --- |
| 도메인 규칙·action 분기 | Vitest(`tests/unit`) | 상태 계산, 필터·정렬, URL 정규화, 방문자 제출 순서 | `pnpm test` |
| DB 권한·RPC | pgTAP(`supabase/tests/database`) | RLS·grant, 관리자 RPC, 요청 제한, 재수집 제외 | `pnpm db:test` |
| 사용자 흐름 | Playwright(`tests/e2e`) | production build + 로컬 Supabase seed로 공개 화면·제보·관리자 화면 | `pnpm test:e2e` |

E2E는 로컬 Supabase 주소가 아니면 시작하지 않습니다(`tests/e2e/local-supabase.ts`).
