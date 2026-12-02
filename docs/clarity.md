# 속초모아 Microsoft Clarity 설정과 보는 법

2026-11-30 도입(운영 설정 2026-12-02). GA4가 "몇 명이 무엇을 눌렀나"를 센다면, Clarity는 "한 사람이 화면에서 어떻게 움직였나"를 녹화와 heatmap으로 보여 준다.
국내 사람 방문이 하루 10~25명이라 비율은 흔들리기 쉽다. 그래서 GA4로 "어디가 문제인지"를 고르고, Clarity로 "왜 그런지"를 실제 행동에서 확인한다.
측정 설계와 판단 규칙의 원본은 [analytics-events.md](analytics-events.md)다.

## 코드가 하는 일

| 무엇 | 어디 | 이유 |
| --- | --- | --- |
| 공식 스니펫을 `next/script`(`afterInteractive`)로 넣는다 | `app/layout.tsx`, `lib/analytics/clarity.ts` | npm 패키지 `@microsoft/clarity`는 같은 스크립트를 넣어 주는 얇은 포장이라 의존성을 늘리지 않았다 |
| Vercel 운영(Production) 배포이고 `NEXT_PUBLIC_CLARITY_PROJECT_ID`가 있을 때만 켠다 | `shouldCollectClarity`, `lib/env.ts` | 로컬·preview·E2E 방문이 녹화에 섞이지 않게 |
| 운영자 기기는 스크립트를 불러오지 않는다 | `buildClarityLoaderScript` | GA와 같은 표시(`lib/analytics/internal-traffic.ts`)를 읽는다. 방문이 적어 운영자 녹화가 섞이면 볼 녹화를 찾기 어렵다 |
| `/admin`·`/auth`로 가면 녹화를 끄고(`stop`), `/search`에서는 멈췄다가(`pause`) 떠나면 잇는다(`resume`) | `components/analytics/clarity-runtime.tsx` | 검색 주소(`?q=`)에 검색어 원문이 남는다. 헤더 검색 폼은 주소가 바뀌기 전에 멈춘다(`site-search-form.tsx`) |
| 제보·의견 폼 전체를 가린다(`data-clarity-mask="true"`) | `features/reports`, `features/feedback` 폼 | 입력칸은 Clarity가 늘 가리지만 미리보기·오류 문구까지 덮는다 |
| custom tag 두 개만 붙인다 | `clarity-runtime.tsx` | 식별(`identify`)은 쓰지 않는다. 값이 적어야 필터에서 고르기 쉽다 |
| GA 이벤트 몇 가지를 Clarity 사용자 지정 이벤트로도 보낸다(이름만) | `lib/analytics/events.ts`, `getClarityEventName` | "원문을 누른 세션만" 같은 녹화 필터와 퍼널에 쓴다(2026-12-02) |

custom tag:

| 태그 | 값 | 쓰는 곳 |
| --- | --- | --- |
| `landing_type` | `home`, `event_list`(분야·월별), `event_detail`, `place_list`, `place_detail`, `map`, `notice`, `other` | "행사 상세로 들어온 세션"처럼 첫 화면으로 나눠 본다. 새로고침하면 그 화면 값이 하나 더 붙는다 |
| `in_app_browser` | `kakaotalk`, `naver`, `daum`, `instagram`, `facebook`, `line`, `band`. 일반 브라우저는 붙이지 않는다 | 앱 안 브라우저에서만 생기는 문제(하단 바 가림 등)를 따로 본다 |

Clarity 사용자 지정 이벤트(GA 이벤트 이름 그대로, 파라미터 없음):

| 이벤트 | 쓰는 곳 |
| --- | --- |
| `application_link_clicked`, `source_link_clicked`, `place_link_clicked`, `map_link_clicked`, `share` | GA 주요 이벤트(계획 행동). 누른 세션과 안 누른 세션의 녹화를 나눠 본다 |
| `poster_viewed` | 질문 1. 포스터를 크게 보는지 |
| `select_content_<content_source>` (예: `select_content_related_events`, `select_content_similar_places`, `select_content_place_detail`) | 질문 1·2. 관련 행사·비슷한 장소·근처 행사로 이어 갔는지 |
| `notice_banner_clicked`, `notice_banner_dismissed` | 질문 3. 공지 띠를 눌렀는지, 닫기만 했는지 |
| `map_place_selected` | 질문 3. 지도에서 장소 핀을 눌러 행사를 열었는지 |

## 처음 설정(운영자가 할 일)

1. [clarity.microsoft.com](https://clarity.microsoft.com)에 로그인해 새 프로젝트를 만든다. 이름은 `속초모아`, 사이트 주소는 `sokchomoa.com`, 업계는 "여행 및 교통".
   설치 방법을 묻는 화면에서는 아무것도 설치하지 않는다. "수동으로 설치"의 추적 코드가 이 저장소의 스니펫과 같다(2026-12-02 확인).
2. **설정 > 개요**의 프로젝트 ID(영문 소문자·숫자 10자)를 복사한다. 2026-12-02에 만든 프로젝트의 ID는 `zmnu76y1jo`이고, 브라우저에 그대로 보이는 값이다.
3. Vercel 프로젝트 > Settings > Environment Variables에 `NEXT_PUBLIC_CLARITY_PROJECT_ID`를 **Production에만** 넣는다.
   `NEXT_PUBLIC_` 값은 빌드할 때 코드에 박히므로, 넣은 뒤 다시 배포해야 켜진다. 개인정보 처리방침(2026-12-02 시행)이 함께 배포되어 있어야 한다.
4. **설정 > 마스킹**
   - 마스킹 모드가 "균형 잡힘"(기본값)인지 확인한다. "편안함"으로 바꾸지 않는다. 입력칸은 어느 모드에서도 가린다.
   - "쿼리 매개 변수 마스크"에 `q`를 추가한다. 녹화에 남는 페이지 주소에서 검색어 값을 가린다. 코드가 검색 화면에서 녹화를 멈추지만, 한 겹 더 막는다.
5. **설정 > 통합 > Google Analytics**를 켠다. GA4 속성(546289764)을 고르면 GA4 쪽에 Clarity 녹화 주소가 들어가,
   GA에서 고른 세션(예: 원문 클릭한 사람)의 녹화를 바로 열 수 있다.
6. 배포 다음 날, 운영자 기기가 아닌 브라우저(시크릿 창)로 행사 상세와 검색을 열어 본 뒤 **Recordings**에서
   - 행사 상세 녹화가 보이는지, Filters > Custom tags에 `landing_type`이 생겼는지(반영까지 30분~2시간)
   - 검색 화면이 녹화에 없고, 제보 화면은 회색 상자로 가려졌는지
   를 확인한다.

2026-12-02에 1~5번을 마쳤다. 봇 감지·쿠키·Copilot은 기본으로 켜져 있다.

## 데이터가 쌓인 뒤 할 일

- **퍼널(설정 > 퍼널)**: 사용자 지정 이벤트가 한 번 들어온 뒤(배포 1주 뒤) 만든다. 단계로 고를 이벤트가 그때부터 목록에 보인다.
  - "행사 상세 → 계획 행동": 1단계 URL이 `/events/`로 시작, 2단계 이벤트 `source_link_clicked` 또는 `application_link_clicked`
  - "장소 상세 → 이어 가기": 1단계 URL이 `/places/`로 시작, 2단계 이벤트 `place_link_clicked` 또는 `select_content_similar_places`
  각 단계에서 빠진 세션의 녹화를 바로 열 수 있다. 비율은 GA4로 판단하고, 퍼널은 빠진 사람의 녹화를 찾는 입구로 쓴다.
- **Copilot**: 녹화·heatmap 화면의 요약 버튼으로 "이 녹화들에서 공통으로 막힌 곳"을 물어볼 수 있다. 요약은 출발점이고, 결론은 녹화를 직접 보고 낸다.
- **하지 않은 설정**: IP 차단은 쓰지 않는다. 운영자 기기는 코드가 이미 빼고, 휴대폰은 IP가 계속 바뀐다. AI 가시성(AI 답변 인용·봇 활동)은
  도메인 연결과 CDN 연동이 필요해 이번 범위에서 뺐다.

## 질문별로 보는 법

방문이 적어 heatmap은 최소 2주를 모은 뒤 본다. 녹화는 한 질문에 10~20개를 보고, 같은 행동이 세 번 이상 나오면 메모한다.
녹화 목록은 **Filters**로 좁히고, 필터는 저장(Save as segment)해 다음에 다시 쓴다.

### 1. 행사 상세로 들어온 사람이 어디까지 내리고 무엇을 누르나

- 녹화: Filters > Custom tags `landing_type = event_detail`, Device = Mobile. 세션 길이 10초 이상으로 거른다.
  Custom events에 `source_link_clicked`가 있는 세션과 없는 세션을 따로 열어, 원문을 누른 사람이 그 전에 무엇을 봤는지 비교한다.
  포스터를 누르는지, 날짜·장소 줄에서 멈추는지, 관련 행사 묶음까지 내려가는지, 하단 행동 바(원문·신청·공유)를 언제 누르는지 본다.
- Heatmaps: URL을 `/events/`로 시작(Starts with)하게 묶어 여러 행사를 한 장으로 본다.
  - Scroll: 관련 행사 묶음 위치의 도달 비율. 절반 아래면 묶음을 위로 올릴지 검토한다
  - Click: 포스터·하단 바·관련 행사 카드의 클릭 분포. 누를 수 없는 곳(사진·글자)에 몰리면 dead click이다
- GA4와 맞춰 보기: 관련 행사 클릭률(약 10%)이 낮은 이유가 "안 보여서"(scroll 도달이 낮음)인지 "보고도 안 눌러서"인지 가른다.

### 2. 장소 상세로 들어온 사람이 다른 장소·행사·지도로 이어 가나

- 녹화: `landing_type = place_detail`. Custom events `select_content_similar_places`·`select_content_place_detail`·`place_link_clicked`가 있는 세션과
  아무것도 없는 세션을 나눠 본다. Visited URL에 `/map`을 넣으면 지도로 이어 간 세션이다.
- Heatmaps: URL `/places/`로 시작. 예외로 목록(`/places`, `/places/category/`)은 따로 본다.
  지도 카드·비슷한 장소·길찾기 버튼의 클릭과 그 위치까지의 scroll 도달을 본다.
- Dashboard의 Quick backs(들어오자마자 뒤로 가기)가 장소 상세에서 많으면, 검색 결과와 첫 화면 내용이 맞지 않는다는 신호다.

### 3. 지도 탭에서 막히는 곳, 공지 띠가 무시되는 이유

- Dashboard: Rage clicks(같은 곳 연타)와 Dead clicks(눌러도 반응 없음)의 페이지 목록에서 `/map`을 고른다. 거기서 바로 녹화를 연다.
  지도 표시(marker)·분야 칩·장소 패널 닫기에서 연타가 나오면 터치 영역이나 반응 속도 문제다.
- 녹화: `landing_type = map` 또는 Visited URL `/map`. 지도를 움직이다 그냥 떠나는지, 장소 패널을 열고 행사로 가는지 본다.
- 공지 띠: 아무 첫 화면의 Click heatmap에서 헤더 아래 띠를 본다. 띠는 내리면 사라지므로 Scroll heatmap 맨 위만 본다.
  녹화에서 띠가 보인 뒤 바로 내리는지(읽지 않음), 닫기만 누르는지(`notice_banner_dismissed`), 띠를 눌러 공지로 가는지(`notice_banner_clicked`) 나눠 센다.
  GA4의 공지 띠 열기·닫기 이벤트 수와 함께 본다.

### 4. 홈 첫 화면에서 무엇을 보고 떠나나

- 녹화: `landing_type = home`, Exit URL이 `/`인 세션(홈에서 바로 떠난 방문). 첫 화면에 머문 시간과 마지막으로 본 곳을 본다.
- Heatmaps: URL `/` 정확히(Exact). Scroll은 첫 화면 아래로 몇 %가 내려가는지, Click은 "지금 많이 보는 행사" 배너·분야 탭·행사 카드 중 어디를 누르는지.
- 하루 방문 대부분은 상세로 바로 들어오므로 홈 표본은 작다. 한 달 단위로 본다.

## 주의

- Clarity 숫자(세션 수, 클릭 수)는 GA4와 세는 방식이 달라 맞지 않는다. 판단 숫자는 GA4로 내고, Clarity는 이유를 찾는 데 쓴다.
- 녹화에서 개인정보(이름·전화번호)가 보이면 그 요소에 `data-clarity-mask="true"`를 붙이고, Clarity에서 그 녹화를 지운다.
- 쿠키 동의(Consent API)는 유럽(EEA)·영국·스위스 방문에만 강제된다(2025-10-31부터). 해외 방문은 대부분 봇이라 따로 처리하지 않았다.
