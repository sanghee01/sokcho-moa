# 컴포넌트 명세

공통 UI 부품(`components/ui/`, `components/admin/`)과 도메인 화면 부품(`features/*/components/`)의 규칙입니다.
색·타이포·모서리 토큰은 [DESIGN.md](../DESIGN.md), 화면별 배치는 [public-pages.md](public-pages.md)·[admin-pages.md](admin-pages.md)를 함께 봅니다.

---

## 공통 컴포넌트를 만드는 순서

1. **아래 표에 먼저 규칙을 적습니다.** 표에 없는 부품이 필요하면 구현 전에 행을 추가하고, 그 변경을 같은 PR에 넣습니다.
2. 위치는 [architecture.md의 폴더](../../docs/architecture.md#폴더) 규칙을 따릅니다. 두 개 이상의 feature가 쓰면 `components/ui/`,
   한 feature만 쓰면 `features/<도메인>/components/`에 둡니다. 화면마다 비슷한 부품을 따로 만들지 않습니다.
3. 변형(variant)과 크기 이름은 앱에서도 그대로 쓸 수 있게 플랫폼 중립적으로 짓습니다(`primary`, `md`. `card-hover` 같은 웹 용어는 쓰지 않음).
4. 지금 있는 공통 스타일 helper: `components/ui/button-styles.ts`, `components/ui/form-styles.ts`, `components/ui/form-field.tsx`.

---

## 공통 컴포넌트 목록

| 컴포넌트 | 규칙 |
| --- | --- |
| **Button** | 눈에 띄어야 하는 행동은 채운 버튼: `primary`(파랑, 화면마다 하나: 행사 상세에서 신청 가능한 `신청·예매` 또는 단독 `행사 안내`, 가볼만한 곳 상세 `공식 홈페이지`), `accent`(차콜, primary 옆의 두 번째 채운 행동: 가볼만한 곳 상세 `예매하기`). 나란히 놓인 보조 행동은 바탕색으로 구분: `tonal`(연한 파랑: `신청·예매` 옆의 보조 `행사 안내`, 신청 마감 안내의 같은 분야 목록 보기, 지도에서 보기, 상세 하단 목록 링크), `neutral`(연한 회색: 자세히 보기). `secondary`(흰 바탕 + 테두리)는 공유하기처럼 부가 기능에만. `danger`(빨강)는 되돌릴 수 없는 동작을 확정하는 확인 창 안의 버튼에만 쓰고, 확인 창을 여는 "삭제" 버튼은 `secondary`입니다(2026-11-07). 관리자 화면도 같은 helper(`getButtonClassName`)를 씁니다(2026-11-07). 높이 44px(`md`). 상세 하단 바도 44px입니다(2026-11-07 사용자 결정으로 유지). 버튼 안의 아이콘과 글자는 줄어들지 않습니다(`*:shrink-0`): 자리가 모자라면 버튼을 줄이지 말고 배치를 바꿉니다(2026-11-21). 글자 앞에 아이콘이 있는 버튼은 아이콘(16px)+글자 묶음을 가운데에 둡니다(2026-11-29 사용자 결정). 관리자 상태 버튼의 로딩 표시도 글자를 밀지 않게 겹쳐 둡니다(2026-11-21). **한 화면에 primary는 하나.** 바탕색 없이 글자만 있는 버튼은 쓰지 않습니다(2026-11-07 사용자 결정; 행사 상세 CTA 위계는 2026-12-08 개편) |
| **Tabs**(분야 탭, 진행중/마감/월별) | 높이 44px, `text-label`. 분야 탭은 알약 탭: 선택 시 `primary`로 채우고 흰 글자. 진행중/마감/월별은 밑줄 탭: 선택 시 2px `primary` 밑줄. 좌우 스크롤 없이 한 줄에 둡니다 |
| **BottomNavigation / HeaderNavigation**(주요 메뉴) | `components/layout/site-navigation.tsx`. 모바일 하단 탭(높이 64px + safe area, `md:hidden`, 홈 · 행사 · 가볼만한 곳 · 지도 4칸)과 `md` 이상 헤더 가로 메뉴(행사 · 가볼만한 곳 · 지도). 같은 이름("주요 메뉴")으로 보이고, 한 화면에는 하나만 보입니다 |
| **SegmentedControl**(정렬) | `surface-muted` 바탕 안의 버튼 묶음. 선택된 버튼은 `primary`로 채우고 흰 글자. 밑줄 탭과 모양을 달리해 "보는 범위"와 "순서"를 구분합니다 |
| **BannerCarousel** | `components/ui/banner-carousel.tsx`. 5초 자동 넘김(멈춤 버튼, 마우스·초점·터치 시 잠시 멈춤, 움직임 줄이기 설정 시 끔), 밀어서·`md` 이상 좌우 버튼으로도 넘김, 아래 점 표시(밝은 이미지 위에서도 보이게 점 묶음 뒤에 `image-scrim` 알약을 깜, 2026-12-09). `md` 이상에서는 장의 내용을 좌우 버튼 안쪽(좌우 여백 64px)에만 둬 버튼이 글자를 가리지 않게 합니다. 장마다 `role="group"`, 묶음은 `aria-roledescription="carousel"`. 점·멈춤·좌우 버튼은 보이는 모양은 작게 두고 누르는 영역을 44px로, 점 사이는 8px로 둡니다(2026-11-07) |
| **Badge** | 상태 표시(`components/ui/badge.tsx`). `text-caption`, 굵기 500, `rounded-badge`, `gap-1.5`. 한 항목 최대 2개([DESIGN.md 행사 상태의 색](../DESIGN.md#행사-상태의-색)). 톤은 `primary`(`bg-primary-subtle text-primary-text`, 처리 필요·주의), `success`, `danger`, `muted`, `neutral` 다섯 가지이고, 선택적 `dot` prop(`6×6px` 원형 점)을 켤 수 있습니다. 관리자 장소·공지·배너 목록의 상태 배지는 `dot`을 켠 4축 색(`primary`·`success`·`danger`·`muted`)으로 통일합니다(2026-12-31) |
| **AdminStatusSelect**(관리자 상태 드롭다운 & 삭제 아이콘) | `components/admin/status-select.tsx`(예전 `StatusToggle` 버튼 묶음 대체, 2026-12-31). 행사 목록·행사 수정 헤더·제보·의견 카드에서 현재 상태 표시와 상태 전환을 색 틴트 인라인 드롭다운(`[● 상태 ▾]`, 높이 44px, `min-w-32`, `rounded-control`, `text-label` 굵기 600) 하나로 처리합니다. 톤은 4축(`primary`·`success`·`danger`·`muted`)을 쓰며, 저장 중에는 좌측 점을 `Loader2` 스피너로 바꾸고 `aria-busy="true"`와 `sr-only` 상태 안내를 알립니다. 팝오버(`role="listbox"`, `z-40`, `shadow-floating`)는 `overflow-x-auto` 표에서 잘리지 않게 `document.body` Portal + 뷰포트 기준 fixed 위치 계산(하단 공간 부족 시 위로 플립)으로 띄우고, `ArrowDown`/`ArrowUp`/`Home`/`End`/`Enter`/`Space`/`Escape` 키보드 조작과 닫힘 시 트리거 초점 복귀를 지원합니다. 삭제 트리거는 드롭다운 옆에 분리된 44×44px 아이콘 버튼(`Trash2`, `components/admin/delete-icon-button-styles.ts`, 평상시 `text-content-subtle`, hover 시 `bg-danger-subtle text-danger`, `aria-label="<항목 제목> 삭제"`)으로 두고 누르면 기존 `ConfirmDialog`를 엽니다. 각 수정 페이지 하단 위험 구역(`bg-danger-subtle`)의 삭제 버튼은 기존 `secondary` 텍스트 버튼을 유지합니다 |
| **HomeFeaturedToggle**(관리자 홈 노출 별) | `features/places/admin/components/home-featured-toggle.tsx`. 관리자 장소 목록 카드와 장소 수정 화면에 두는 아이콘만 있는 버튼(2026-12-11 사용자 결정: 글자 버튼 대신 북마크처럼 별). 꺼짐은 빈 별(`Star`, `content-subtle`), 켜짐은 꽉 찬 별(`fill` `currentColor`, `primary`). 아이콘 20px, 누르는 영역 44×44px(`size-11`), 둥근 바탕은 hover 때만 `surface-muted`, 초점은 전역 `:focus-visible` 테두리. 이름은 상태와 상관없이 `홈 노출, <장소 이름>`이고 켜짐은 `aria-pressed`로 알립니다(WAI-ARIA APG Button). 4곳이 다 차면 빈 별은 비활성(`opacity-40`)이고, 목록 위 "홈 노출 4/4" 줄이 하나를 먼저 끄라고 안내합니다. 목록 카드는 별만 두고, 장소 수정 화면은 제목 아래·폼 위에 별 + 오른쪽에 폼 라벨 스타일 "홈 노출"과 도움말 스타일 한 줄("켜면 홈의 “요즘 속초 가볼만한 곳”에 보여요. 공개·정상 운영 중인 곳만, 최대 4곳", 별의 `aria-describedby`)을 둡니다(2026-12-11 사용자 결정). 실패 문구는 별 옆 `role="status"`에 보입니다. 관리자 장소 목록에는 행사 검수 상태와 같은 칩(**FilterChip**) 줄 "전체 · 홈 노출"을 두어 켠 곳만 볼 수 있고, 주소(`/admin?tab=places&filter=home-featured`)에 남습니다 |
| **EventCard**(포스터 카드) | `features/events/components/event-card.tsx`. 카드 전체가 링크 하나. 포스터(4:5) 위에 분야(왼쪽 위, 주제 페이지에서는 생략), NEW(오른쪽 위), 날짜와 상태 배지 ≤2(아래)를 흰 바탕 글자 띠로 얹고, 포스터 아래에는 제목(`text-body font-semibold`, 2줄)과 장소(1줄)만 둡니다. 참여 대상(가족·성인·누구나)과 조회수·출처는 카드에 쓰지 않고 상세에 둡니다 |
| **FactList**(핵심 정보) | 행 모양은 `components/ui/fact-list.tsx`의 `FactRow`, 장소·주소 아래 지도 링크는 `FactMapLink`(행사·가볼만한 곳 공통, 2026-11-29). 무엇을 담을지는 `event-fact-list.tsx`·`place-fact-list.tsx`가 정합니다. 아이콘 + 값 행. 행 사이는 `line` 구분선. 지도·원문 링크는 값 오른쪽 글자 링크 |
| **BottomActionBar** | `components/ui/bottom-action-bar.tsx`(행사·가볼만한 곳 상세 공통, 2026-11-29). accent 링크(있을 때만) → primary 링크 → 공유하기(`components/ui/share-button.tsx`) 순서이고, 가볼만한 곳은 버튼이 3개면 `sm` 미만에서 공유하기가 아이콘만 보입니다(이름은 화면 읽기용으로 남김). 행사는 글자가 짧아 3개여도 글자를 유지합니다(2026-11-29 사용자 결정). 각 상세는 어떤 링크를 둘지만 정합니다(`event-action-bar.tsx`, `place-action-bar.tsx`). 모바일은 화면 아래 고정, `lg`에서는 본문 안. 흰 배경 + 위쪽 그림자. 위 여백 12px, 아래 여백 20px + safe-area(2026-11-07) |
| **NoticeBanner**(공지 띠) | `features/notices/components/notice-banner.tsx`. 헤더 아래 한 줄: `primary-subtle` 바탕, 확성기 아이콘 + 종류(`primary-text`) + 제목(한 줄 말줄임, 누르면 공지 목록의 그 글로), 오른쪽 닫기 버튼(44px, "공지 닫기"). 한 번에 글 하나만 보입니다. 닫은 방문자에게 그렸다 지우면 화면이 덜컹거려, 띠 바로 뒤의 inline script가 첫 그리기 전에 숨깁니다(쿠키로 서버에서 판단하면 모든 페이지가 동적으로 바뀜) |
| **PlacePhotoFigure**(장소 대표 사진) | `features/places/components/place-photo.tsx`. 3:2 상자(`rounded-card`)로 자리를 먼저 잡고(`aspect-3/2`) 바로 불러옵니다. 바로 아래 오른쪽에 출처 한 줄(`caption`, `content-subtle`, 원본 페이지로 가는 밑줄 링크, 누르는 높이 44px은 링크 위아래 투명 영역으로 확보, 2026-11-29 사용자 결정). 사진 위에 글자·배지를 얹지 않습니다. 대체 텍스트는 이름이 아니라 보이는 장면을 적습니다. 사진은 공개 라이선스 사진(CC0·BY·BY-SA, 공공누리 제1유형)이나 시설·지자체 **공식 누리집에 게시된 대표 사진**을 씁니다. 공식 사진은 행사 포스터와 같은 방식으로 출처와 원본 페이지를 표시하고(`data/activity-places.json`의 `imageProvenance`에 출처·원본 주소 기록), 내려 달라는 요청이 오면 바로 뺍니다(2026-11-21 사용자 결정). 네이버·블로그·예매 사이트 사진은 쓰지 않습니다. 출처 문구가 없는 사진은 화면에 나오지 않습니다(`selectPlacePhoto`, DB 제약). 파일은 `public/places/<slug>.webp`(폭 1200px)와 `<slug>-thumb.webp`(240×240)를 함께 둡니다 |
| **FilterChip**(분야·분류 칩) | `components/ui/filter-chip-styles.ts`의 `getFilterChipClassName`. 행사 분야 탭·가볼만한 곳 분류·지도 분야·검색 범위가 같은 모양을 씁니다(2026-11-21 사용자 피드백: 통일). 보이는 알약 36px(`rounded-full`), 누르는 영역은 바깥 링크·버튼 44px. 선택: `primary` 채움 + 흰 굵은 글자, 나머지: 흰 바탕 + `line-strong` 테두리 |
| **FilterSelect**(칩 줄의 고르기 칸) | `features/places/components/filter-select.tsx`. 분류 칩과 같은 36px 알약 테두리 + 굵은 글자(16px, iOS 확대 방지) + 아래 화살표(칩과 구분), 누르는 높이 44px, 폭은 고른 보기 글자에 맞춤, 화면 읽기용 이름(`aria-label`)만 둡니다. 가볼만한 곳 지역이 씁니다 |
| **PlaceRegionSelect**(가볼만한 곳 지역 고르기) | `features/places/components/place-region-select.tsx`. `FilterSelect` + GET 폼. 고르면 주소의 다른 값은 두고 `?region=`만 바꿔 옮깁니다. 기본값은 목록이 속초, 검색이 전체 지역입니다(검색은 이름으로 찾으면 고성 장소도 바로 나와야 함). 장소가 있는 지역이 둘 이상일 때만 보입니다. 가볼만한 곳 목록의 분류 칩 줄 맨 앞(사이에 세로 구분선 `filterSelectDividerClassName`)과, 검색에서 "가볼만한 곳" 범위를 고르고 결과가 두 지역 이상일 때 범위 칩 줄 끝(자리가 모자라면 다음 줄로 꺾임)에 둡니다(A안, 2026-11-22 사용자 결정). 지도에는 두지 않습니다(지역으로 거르지 않음). 검색은 스크립트가 없어도 "보기" 버튼으로 제출되고, 정적 목록은 스크립트가 없어도 select를 바꾸면 CSS가 바로 거릅니다(주소는 바뀌지 않음) |
| **ActivityCategoryNav**(가볼만한 곳 분류 칩) | `features/places/components/activity-category-nav.tsx`. `navigation` "가볼만한 곳 분류", FilterChip 모양. 모바일은 한 줄에서 가로로 밀어 보고, `sm` 이상은 여러 줄로 꺾습니다. 고른 칩은 주소로 정하고, 칩 줄이 새로 그려질 때 고른 칩이 보이게 밉니다(`selected-chip-scroller.tsx`, 2026-11-24) |
| **ListRow**(줄 전체가 링크인 목록 줄) | `components/ui/list-row-styles.ts`의 `listRowLinkClassName`. 문의·가볼만한 곳·공지 목록이 씁니다. hover 배경이 글자에 붙지 않게 좌우 12px 안쪽 여백을 두고, 배경은 위아래 구분선 사이를 꼭 맞게 채웁니다(2026-11-21 사용자 피드백) |
| **BackToListLink**(상세 맨 위 목록 링크) | `components/ui/back-to-list-link.tsx`. "‹ 행사 목록" 또는 "‹ 명소 목록"처럼 목적지를 붙인 글자 링크(`text-label`, `content-muted`, 44px). 목록(행사 목록·분야, 월별, 가볼만한 곳·분류, 지도, 검색)에서 들어왔으면 브라우저 뒤로 가기처럼 그 화면의 그 위치로 돌아갑니다(2026-11-22 사용자 결정). 바로 들어왔거나 다른 상세에서 왔으면 행사 상세는 행사 목록(`/events`), 가볼만한 곳 상세는 그 장소 지역의 명소 목록(`/places` 또는 지역 쿼리 포함)으로 갑니다(`components/layout/list-return.ts`, `app/events/[slug]/page.tsx`). 맨 아래 `tonal` 버튼(`appearance="button"`)도 같은 부품입니다(2026-11-21 사용자 결정) |
| **InfoNote**(안내 띠) | `features/places/components/info-note.tsx`(가볼만한 곳 목록만 써서 그 feature에 둠. 다른 화면도 쓰면 `components/ui`로 올림). 옅은 `primary-subtle` 바탕 + 왼쪽 4px `primary` 선 + 정보 아이콘, 한두 문장(2026-11-21) |
| **PlaceCard**(홈·행사 상세 장소 카드) | `features/places/components/place-card.tsx`(2026-12-10 홈 요약 명세 v1). 카드 전체가 링크 하나. 사진 → 분류(`caption`, `content-subtle`) → 이름(`title-3`) → 한 줄 소개(모바일 `caption` 2줄 자름, `lg` `label`). 사진은 모바일 정사각(썸네일, 2×2 격자 칸 폭), `md` 이상 4:3(원본), `rounded-card`, `object-cover`, 사진 위에 글자를 얹지 않고 비율로 자리를 먼저 잡습니다. 행사 상세 주변 명소 2~4곳에는 `distanceKm`을 넘겨 분류 앞에 직선거리(`tabular-nums`)를 표시합니다. **사진이 없는 카드**는 같은 비율의 `surface-muted` 상자 가운데에 지도 핀 아이콘을 둡니다(2026-12-10) |
| **ActivityPlaceRow**(즐길거리 목록 줄) | `features/places/components/activity-place-row.tsx`. 줄 전체가 링크 하나. 분류(전체 목록·분류 페이지에서는 생략) → 이름(`title-3`) + 운영 상태 배지(정상이 아닐 때만 1개) → 한 줄 소개(`label`, `content-muted`) → 요금 · 조건 태그(`caption`, `content-subtle`). 오른쪽에 80px 정사각 썸네일(`rounded-control`, 대체 텍스트는 장면 설명 또는 장소명 — 2026-12-06 네이버 서치어드바이저 빈 alt 경고 대응), **사진이 없으면 썸네일 자리와 화살표(`>`)를 모두 두지 않고 글이 폭 전체를 씁니다**(2026-11-21 사용자 피드백). 줄 사이는 `line` 구분선. 행사 상세 주변 명소가 한 곳이면 한 줄을 표시하고, `distanceKm`을 넘겨 지역 대신 분류 앞에 직선거리를 표시합니다. |
| **FormField** | `components/ui/form-field.tsx`. 라벨(위) + 입력창 + 도움말 + 칸 오류(아래, `role="alert"`, `danger`). 선택 칸만 `(선택)`. 입력창에는 `getFieldControlProps`로 `aria-invalid`·`aria-describedby`를 붙입니다. 관리자 폼과 로그인 폼도 같은 입력 스타일(`form-styles.ts`)을 써서 입력 글자가 16px입니다(2026-11-07) |
| **SearchField** | 둥근(`rounded-full`) 입력창, 글자 16px, 테두리 `line-input`, 왼쪽 돋보기. 헤더(`lg` 이상, 높이 44px, `components/layout/site-header-actions.tsx`)와 검색 화면(`components/layout/site-search-field.tsx`, 높이 48px, 지우기 버튼)이 같은 모양이고 `search` 역할 이름은 "사이트 검색"입니다. 일반 GET 폼이라 `/search?q=`로 갑니다 |
| **EmptyState** | 실제 상황을 말하는 한 문장 + 갈 만한 곳 하나(보조 버튼). 사용자가 하지 않은 일을 시키지 않습니다. 검색 결과 없음 → "검색 지우기", 마감 탭이 빔 → "진행 중인 ○○ 보기", 분야에 일정이 없음 → "전체 행사 보기", 예전 주소의 조건 → "조건 지우기". 분야 이름 뒤에는 받침에 따라 바뀌는 조사를 붙이지 않고 "기록이", "일정이" 같은 고정된 말을 씁니다 |
| **Skeleton** | 실제 내용과 같은 자리를 차지하는 자리 표시(제보 폼, 관리자 화면). 공개 목록·상세에는 두지 않습니다. 크롤러가 HTML에서 본문을 읽도록 `loading.tsx`를 빼고, 이동 중 표시는 `TransitionLink`로 합니다(2026-11-15) |
| **Dialog**(대화상자·시트) | 아래 [Dialog 규칙](#dialog-규칙). 되돌릴 수 없는 동작의 확인은 `components/ui/confirm-dialog.tsx`(`ConfirmDialog`, `ConfirmDialogActions`, `ConfirmDialogButton`) 하나만 씁니다(관리자 삭제·재수집 허용, 2026-11-06 사용자 결정). 브라우저 기본 `confirm()`과 "확인했습니다" 체크박스는 쓰지 않습니다 |

---

## Dialog 규칙

화면을 덮는 안내·확인 창입니다. 첫 사용처는 관리자 삭제·재수집 허용 확인 창(`ConfirmDialog`)이고, 다음은 iOS "홈 화면에 추가" 안내입니다(알림 1단계, 웹 푸시와 함께 구현).

- **모양**: 모바일(`md` 미만)은 아래에서 올라오는 시트(bottom sheet), `md` 이상은 가운데 대화상자(최대 폭 `28rem`)입니다.
  `rounded-card`, `shadow-floating`을 쓰고, 시트는 아래쪽 safe-area 여백을 더합니다.
- **높이**: 화면 높이의 최대 `85svh`. 내용이 길면 창 안에서 스크롤하고, 제목 줄과 아래 버튼 줄은 고정합니다.
- **구현**: HTML `<dialog>`와 `showModal()`을 씁니다. 초점 가두기, `Esc`로 닫기, 뒤 화면 비활성(inert)을 브라우저가 처리하므로 새 라이브러리를 들이지 않습니다.
- **접근성**: `aria-labelledby`로 제목을 연결합니다. 닫기 버튼은 오른쪽 위 44×44px이고 이름은 "닫기"입니다. 닫히면 연 버튼으로 초점을 돌려줍니다.
- **버튼**: primary 하나("확인했어요" 등)와, 필요하면 보조 버튼 하나("다시 보지 않기")까지만 둡니다.
- **열리는 때**: 원칙적으로 사용자가 누른 동작의 결과로 엽니다. 페이지를 열 때 자동으로 띄우는 것은 정해진 조건(iOS 두 번째 방문 안내)이 있을 때만이며, 닫으면 기록해서 같은 사람에게 반복해서 띄우지 않습니다.
- **배경**: `gray-900` 40% 반투명. 배경을 눌러도 닫힙니다. 단 입력 중인 폼이 있는 창은 배경 클릭으로 닫지 않습니다.
- **움직임**: 시트는 아래에서 200ms 안에 올라옵니다. `prefers-reduced-motion`이면 움직임 없이 나타납니다.
- **이미지 보기**(상세 포스터 크게 보기, `features/events/components/detail/event-poster-viewer.tsx`): 위 모양·높이·버튼 규칙의 예외로 화면 전체를 `image-scrim-strong`으로 덮고 포스터를 원래 비율로 화면 안에 맞춥니다(작은 원본은 늘리지 않음). 닫기 버튼은 포스터와 겹치지 않는 윗줄 오른쪽에 두고, 진한 반투명 원 + 흰 테두리로 어떤 포스터 색 위에서도 보이게 합니다. 포스터 바깥을 누르거나 Esc·뒤로가기로 닫히며, 뒤로가기로 닫아도 페이지를 떠나지 않습니다. 움직임은 200ms 나타나기만 씁니다(2026-11-18 사용자 결정).
- **단계 안내형**(홈 화면 추가처럼 순서가 있는 안내): 단계마다 번호, 한 문장 설명, 그림을 둡니다. 세로로 이어 붙여 스크롤로 읽게 하고, 넘기는 슬라이드(carousel)는 쓰지 않습니다. 그림은 실제 화면을 단순화한 일러스트나 직접 찍은 화면을 쓰고, 다른 회사 아이콘 원본을 복사하지 않습니다.

---

## 접근성 이름 유지

개편해도 E2E가 찾는 역할·이름은 바꾸지 않습니다. 예: `navigation` "주요 메뉴"(하단 탭은 홈·행사·가볼만한 곳·지도, 헤더는 행사·가볼만한 곳·지도)·"행사 분야"·"행사 상태"·"행사 정렬", `search` "사이트 검색", `region` "핵심 정보". 바꿔야 하면 test 변경을 먼저 사용자에게 묻습니다([루트 AGENTS.md의 검증 및 완료](../../AGENTS.md#검증-및-완료)).
