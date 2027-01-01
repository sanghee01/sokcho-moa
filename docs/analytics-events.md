# 속초모아 GA4 측정 설계

## 측정 목표

속초모아의 핵심 가치는 사용자가 흩어진 행사 정보를 찾아 실제 참여 판단에 필요한 공식 정보로 이동하는 데 있다. 클릭 수 자체보다 아래 네 흐름을 측정한다.

1. 탐색: 방문자 대부분은 네이버 검색에서 상세로 바로 들어온다(2026-07-01~11-06 상세 조회 사용자가 전체 사용자의 81.6%). 그래서 둘로 나눠 본다.
   - 목록으로 들어온 사용자가 상세까지 도달하는가
   - 상세로 들어온 사용자가 다른 행사로 이어 가는가(`select_content`의 `related_events`·`event_list`). "한 번 보고 떠난다"를 직접 재는 지표다
2. 참여 의도: 상세 확인 뒤 공식 원문이나 신청·예매로 이동하는가
3. 활용: 지도, 공유, 가볼만한 곳을 쓰는가
4. 재방문: 다시 오는가. 알림(웹 푸시) 계획의 성공 기준이다. 지표는 28일 안 재방문 사용자 비율, 첫 방문 주별 코호트의 1주·4주 재방문율, DAU/MAU다

GA4 주요 이벤트(Key event)는 `application_link_clicked`(2026-10-25 지정), `source_link_clicked`(2026-11-07 지정), `place_link_clicked`·`map_link_clicked`·`share`(2026-11-30 지정)다.
다섯 개 모두 "이 정보로 가 보거나 신청하려 한다"는 계획 행동이다. 행사만 보던 지표에 가볼만한 곳·지도·공유를 더해, 주간 계획 행동 사용자 수 하나로 세 기능의 성과를 함께 본다(2026-11-30 사용자 결정).
신청 링크가 있는 행사는 일부라 원문 클릭을 함께 지정해야 유입 채널별 비교가 된다. 기본으로 들어 있는 `purchase`는 GA가 해제를 막아 두었고 데이터가 없다.
주요 이벤트는 지정한 때부터만 센다.
GA4 숫자로 문제 화면을 고른 뒤 이유는 Microsoft Clarity 녹화·heatmap으로 본다(2026-11-30 도입). 설정과 보는 법은 [clarity.md](clarity.md)에 있다.

## 이벤트 계약

| 이벤트 | 발생 시점 | 주요 파라미터 | 역할 |
| --- | --- | --- | --- |
| `event_detail_viewed` | 행사 상세가 표시될 때마다. 뒤로·앞으로 가기로 숨겨 둔 상세가 다시 보일 때도 `page_view`처럼 센다(2026-11-24) | `event_slug`, `event_category`, `event_audiences`, `application_available` | 상세 도달 |
| `select_content` | 목록·관련 행사·지도 장소 카드·통합 검색·홈 구역 카드·행사 상세 주변 명소에서 행사나 장소를 선택할 때 | 행사: `content_type` = `event`, `content_id`, `content_source`(`event_list`, `related_events`, `event_map`, `place_detail`, `site_search`, `home_weekly_events` 홈 "이번 주·다가오는 속초 행사"(2026-12-09). `popular_events`는 2026-12-09 많이 보는 행사 배너를 없애며 뺌), `event_category`. 장소(2026-11-21): `content_type` = `place`, `content_id`(장소 slug), `content_source`(`place_list`, `site_search`, `similar_places`, `event_map`, `home_featured_places` 홈 "요즘 속초 가볼만한 곳"(2026-12-09)), `place_category`. 행사 상세 주변 명소(2027-01-01)는 `content_source` = `event_nearby_places`, 장소 slug는 `item_id`로 보낸다. | 상세 진입 출처, 상세에서 다른 행사로 이어 가는지. 장소는 가볼만한 곳 목록·검색·지도 가운데 어디서 고르는지 |
| `select_promotion` | 홈 맨 위 관리자 배너를 누를 때(2026-12-09, 2026-12-11부터 홈에만 있음) | `promotion_id`(배너 uuid), `promotion_name`(배너 설명), `creative_slot`(`home_top_<보이던 순서, 1부터>`) | 배너를 계속 둘지, 몇 장까지 돌릴지. 순서별 클릭으로 뒤쪽 장이 보이기는 하는지 본다 |
| `home_view_all_clicked` | 홈 구역의 "전체 보기"를 누를 때(2026-12-09 홈 개편). 위치는 `lg` 이상 제목 줄 오른쪽 글자 링크, `lg` 미만 카드 아래 폭 전체 버튼이고 동시에 하나만 보인다. | `home_section`(`weekly_events` → `/events`, `featured_places` → `/places`) | 홈이 목록으로 가는 입구 노릇을 하는지. 같은 구역의 `select_content`(`home_*`)와 비교해 카드를 바로 고르는지, 전체를 보러 가는지 본다 |
| `bottom_nav_clicked` | 모바일 하단 탭(md 미만)을 누를 때. 지금 있는 탭을 다시 눌러도 센다(2026-12-11). PC 헤더 메뉴는 세지 않는다(이번 범위는 하단 탭만) | `nav_tab`(`home`, `events`, `places`, `map`) | 홈 탭을 맨 앞에 더한 뒤 탭마다 실제로 누르는지. 하단 탭 구성(칸 수·순서)을 유지할지 정한다 |
| `sort_changed` | 정렬 칩으로 정렬 기준을 실제로 변경할 때 | `sort_method`(`latest` 행사일순·기본, `views` 조회순) | 정렬 선호도. 2026-11-06 기본을 `published`에서 `latest`로 바꾸고 `published`·`deadline` 칩을 뺐으므로 그 전후 값을 따로 본다. |
| `application_link_clicked` | 신청·예매 링크를 선택할 때 | `event_slug`, `event_category`, `link_position` | 주요 이벤트. 참여 의도 |
| `source_link_clicked` | 공식 원문·안내 링크를 선택할 때 | `event_slug`, `event_category`, `link_position`, `source_type` | 주요 이벤트. 정보 검증·참여 의도 |
| `map_link_clicked` | 행사 상세의 지도 링크를 선택할 때 | `event_slug`, `link_position`, `map_method` | 방문 의도. 가볼만한 곳의 길찾기는 `place_link_clicked`(`map`)로 센다 |
| `nearby_places_viewed` | 행사 상세의 주변 명소 목록이 화면에 처음 들어올 때, 상세 화면마다 한 번 | `event_category`, `result_count`(1~4) | 명소·지도 이동률의 분모 |
| `nearby_map_clicked` | 행사 상세의 주변 명소에서 내부 지도 링크를 눌렀을 때 | `event_category`, `link_position`(`nearby_header` 또는 `nearby_footer_button`), `result_count` | 명소 목록 노출 뒤 내부 지도 이동 여부와 버튼 위치 |
| `map_place_selected` | 지도 탭(`/map`)에서 핀이나 왼쪽 목록(md 이상)을 눌러 장소 카드를 열 때(2026-11-16) | `map_category`(행사 레이어는 고른 분야, 없으면 `all`. 가볼만한 곳 레이어는 `places` 또는 `places:<분류>`, 2026-11-21), `event_count`(그 장소에 보이는 행사 수. 가볼만한 곳 핀은 0), `select_method`(`pin` 지도 핀, `list` md 이상 왼쪽 목록 판, 2026-11-21) | 지도를 실제로 쓰는지. 지도 페이지 `page_view` 대비 비율과, 이어진 `select_content`(`event_map`)를 함께 본다 |
| `map_category_changed` | 지도 탭의 분야 칩이나 레이어(행사 · 가볼만한 곳) 전환으로 실제로 바꿀 때. 이미 고른 칩은 세지 않는다(2026-11-16, 레이어는 2026-11-21) | `map_category`(바꾼 분야, 행사 "전체"는 `all`. 가볼만한 곳은 `places`·`places:<분류>`) | 지도에서 분야 칩을 남길지 |
| `map_unavailable` | 지도 대신 "지금은 지도를 볼 수 없어요"가 보일 때 화면마다 한 번(2026-11-16). 숨겨 둔 지도 화면이 다시 보여도 한 번(2026-11-24) | `reason`(`missing_key` 키 없음, `auth_failed` 키·등록 주소 오류, `script_error` 지도 SDK를 불러오지 못함) | 운영에서 지도가 죽어 있는지. 0이 아니면 Vercel 환경 변수와 네이버 콘솔의 Web 서비스 URL을 확인한다 |
| `site_search_viewed` | 통합 검색(`/search`) 결과가 그려질 때. 같은 검색어·범위는 한 번만 센다(2026-11-21) | `query_length`, `event_count`, `place_count` | 헤더 검색을 쓰는지, 결과가 0건인 검색이 얼마나 되는지. 검색어 원문은 보내지 않음 |
| `place_region_changed` | 가볼만한 곳의 지역 select로 지역을 실제로 바꿀 때. 이미 고른 값은 세지 않는다(2026-11-22) | `region`(고른 값: `sokcho`·`goseong`·`yangyang`·`all` 전체), `surface`(`place_list` 목록, `site_search` 통합 검색. 지도는 지역으로 거르지 않아 보내지 않는다, 2026-11-22) | 고성·양양 명소를 더 넓힐지, 목록의 기본 지역을 속초로 둘지(아래 판단 규칙) |
| `place_detail_viewed` | 즐길거리 상세(`/places/[slug]`)가 표시될 때마다(2026-11-21). 뒤로·앞으로 가기로 다시 보일 때와 같은 장소를 연달아 열 때도 센다. 2026-11-24 전에는 같은 장소를 연달아 보면 한 번만 셌다(`event_detail_viewed`와 맞춤) | `place_slug`, `place_category`(즐길거리 분류: `water`·`exhibition` 등), `place_region`(장소 지역: `sokcho`·`goseong`·`yangyang`, 2026-11-22) | 즐길거리 상세 도달. 메뉴를 넓힐지 줄일지의 기준 |
| `notice_banner_viewed` · `notice_banner_clicked` · `notice_banner_dismissed` | 헤더 아래 공지 띠가 보일 때(페이지를 처음 열 때 한 번, 닫은 방문자는 보내지 않음, 2026-11-22) · 띠를 눌러 공지 글로 갈 때 · 띠를 닫을 때(2026-11-21) | `notice_id`, `notice_kind`(`notice`, `update`) | 공지 띠가 읽히는지(클릭), 거슬리기만 하는지(닫기). viewed는 두 비율의 분모 |
| `place_link_clicked` | 즐길거리 상세에서 공식 홈페이지·예매하기·길찾기 버튼이나 주소 아래 "네이버 지도" 링크를 선택할 때(2026-11-21, 하단 행동 바로 옮김 2026-11-29) | `place_slug`, `place_category`, `link_type`(`official`, `booking`, `map`) | 방문 의도. `place_detail_viewed` 대비 비율이 행사의 `source_link_clicked` 비율보다 크게 낮으면 상세 구성을 다시 본다 |
| `poster_viewed` | 행사 상세에서 포스터 크게 보기를 열 때. 열 때마다 센다(2026-11-18) | `event_slug`, `event_category` | 크게 보기를 쓰는지. `event_detail_viewed` 대비 비율이 높으면 포스터 여러 장 수집·갤러리를 검토한다 |
| `share` | 네이티브 공유 또는 링크 복사가 성공했을 때 | `method`, `content_type`(`event`, 가볼만한 곳 상세는 `place`, 2026-11-29), `item_id`(slug) | 추천·확산 |
| `status_tab_changed` | 목록의 진행중·마감 탭을 눌러 실제로 바꿀 때. 이미 선택된 탭은 세지 않는다 | `status_tab`(`active` 진행중, `closed` 마감) | 마감 행사를 찾는 수요. 마감 탭을 계속 둘지 |
| `related_events_viewed` | 행사 상세 아래쪽의 "이 행사도 살펴보세요" 목록이 화면 아래쪽 4분의 1을 뺀 영역에 처음 들어왔을 때. 상세 화면마다 한 번, 뒤로·앞으로 가기로 다시 보인 상세도 한 번(2026-11-24) | `event_category` | 관련 행사 클릭률의 분모. 아래까지 내려온 사람이 다른 행사로 이어 가는지 |
| `event_report_submitted` | 제보(행사·가볼만한 곳, 2026-11-21부터 한 폼)가 서버에 접수돼 완료 화면이 보일 때. 입력 오류·서버 오류는 세지 않는다 | 없음 | 제보 완료율(아래 판단 규칙). 제보 폼을 줄일지 |
| `feedback_submitted` | 의견 보내기가 서버에 접수돼 완료 화면이 보일 때 | 없음 | 위와 같음(의견 창구) |

파라미터 이름과 값의 원본은 `lib/analytics/events.ts`의 `AnalyticsEventParams`다. 이벤트 이름이나 파라미터를 틀리면 `pnpm typecheck`에서 걸린다(2026-11-07 사용자 결정).
이 표는 언제 보내고 무엇을 정하려고 세는지를 적는다. 정할 일이 없는 이벤트는 만들지 않는다.

`share`, `select_content`, `select_promotion`은 GA4 권장 이벤트명을 사용한다. 기존 커스텀 이벤트명은 과거 데이터와의 연속성을 위해 유지했다.
검색은 권장 이벤트 `search`가 검색어(`search_term`)를 필수로 받아 쓰지 않는다.

2026-11-06 상세 개편으로 신청·예매와 행사 안내 버튼이 하단 행동 바 하나로 모였다. 두 이벤트의 `link_position`은 그 전 `hero`에서 `action_bar`로 바뀌었다.

2026-11-06 디자인 개편에서 빠른 필터를 없애며 `filter_used`·`filter_reset`(파라미터 `filter_type`·`filter_value`·`filter_action`)을 더 이상 보내지 않는다. 그 전 데이터는 GA4에 남아 있다.

2026-11-21 개편에서 아래 이벤트를 더 이상 보내지 않는다. 그 전 데이터는 GA4에 남아 있다.

- `search_submitted`(`query_length`·`has_query`·`active_filter_count`): 목록 위 검색창을 헤더의 통합 검색(`/search`)으로 옮겼다. 통합 검색은 결과가 그려질 때 `site_search_viewed`로 센다.
- `search_results_viewed`(`result_count`·`query_length`·`status_tab`, 2026-11-22부터): 예전 주소 `/?q=`를 통합 검색(`/search?q=&type=events`)으로 영구 이동해, 목록에서 검색 결과가 그려지는 일이 없어졌다. 검색은 `site_search_viewed`로 센다.
- `nearby_place_clicked`, `map_link_clicked`의 `link_position` = `nearby_place_card`: 2026-11-21에 행사 상세의 주변 명소 구역을 빼며 중단했고 폐기를 유지한다. 함께 뺐던 `nearby_places_viewed`는 2027-01-01 주변 명소 복구 때 다시 보내기 시작했고, 주변 명소 카드 클릭과 내부 지도 이동은 각각 `select_content`(`content_source` = `event_nearby_places`)·`nearby_map_clicked`로 센다.

### 2026-11-07에 더한 이벤트

2026-11-07 점검에서 측정이 비어 있던 곳(검색 결과 수, 진행중·마감 탭, 주변 명소·관련 행사 노출, 제보·의견 접수)에 이벤트를 더했다.

- 이름은 기존 이벤트처럼 `대상_동작`(소문자와 밑줄)으로 짓는다.
- 제출 성공을 직접 보내는 이유: GA4 향상된 측정에도 `form_submit`이 있지만 이 사이트에서는 2026-07-01~11-06에 한 번도 기록되지 않았고(같은 기간 `form_start` 89회),
  기록되더라도 입력 오류로 실패한 제출까지 센다. 자동 이벤트와 헷갈리지 않게 이름도 폼마다 따로 짓는다.
- 제보·의견의 제목·본문·링크와 검색어 원문은 보내지 않는다. 그래서 0건 검색이 많아도 무엇을 찾았는지는 알 수 없다. 검색어 수집은 개인정보 판단이 필요해 뺐다.

## 판단 규칙

숫자를 보기 전에 무엇으로 판단할지 정해 둔다. 모두 운영자 방문을 뺀 사용자 수로 계산하고, 분모 사용자 수를 함께 적는다.

| 판단 | 계산 | 기준 |
| --- | --- | --- |
| 제보·의견 폼을 줄일지 | `/report`의 `page_view` → 같은 경로의 `form_start` → `event_report_submitted`(의견은 `/feedback`, `feedback_submitted`) | 검색창도 `<form>`이라 `form_start`가 생기므로 반드시 페이지 경로로 거른다 |
| 마감 탭을 둘지 | 목록 `page_view` 사용자 중 `status_tab_changed`(`closed`) 사용자 비율 | 몇 달 쌓인 뒤 본다 |
| 검색이 쓸모 있는지 | `site_search_viewed` 사용자 중 `select_content`(`content_source` = `site_search`) 사용자 비율. 결과 0건 비율은 `event_count` + `place_count` = 0 | 기준값은 출시 뒤 쌓이면 사용자가 정한다(2026-11-21) |
| 가볼만한 곳 입구를 키울지 | `place_detail_viewed` 직전 `select_content`(`content_type` = `place`)의 `content_source` 나눔: `place_list` · `site_search` · `event_map` · `similar_places` · `home_featured_places` · `event_nearby_places` | 한쪽이 대부분이면 그 입구를 키우고, 거의 없는 입구는 줄일지 본다(2026-11-21) |
| 지도 왼쪽 목록 판을 남길지 | 기기 카테고리 = desktop인 `map_place_selected` 가운데 `select_method` = `list` 비율(GA에는 화면 폭이 없어 기기로 나눈다. 목록 판은 md 이상에만 있다) | 거의 쓰지 않으면 지도를 넓게 쓰도록 판을 줄인다(2026-11-21) |
| 고성·양양을 더 넓힐지, 기본 지역을 속초로 둘지 | 가볼만한 곳 목록(`/places`, `/places/category/…`) `page_view` 사용자 중 `place_region_changed`(`surface` = `place_list`) 사용자 비율과 `region` 나눔. 고성·양양 장소의 `place_detail_viewed`(`place_region` = `goseong`·`yangyang`) 비율을 함께 본다 | 기준값은 출시 뒤 쌓이면 사용자가 정한다. 바꾸는 사람이 드물면 지금처럼 속초 기본, 고성·양양을 고르는 사람이 많으면 장소를 더 넓히거나 기본값을 다시 본다 |
| 홈 배너를 둘지, 몇 장 돌릴지 | 홈(`/`) `page_view` 사용자 중 `select_promotion` 사용자 비율. `creative_slot`별 클릭 수로 2번째 장 이후가 눌리는지 본다. 배너는 노출 이벤트를 따로 두지 않아 분모는 홈 방문자다 | 기준값은 배너를 몇 주 돌린 뒤 사용자가 정한다(2026-12-09). 뒤쪽 장이 거의 안 눌리면 장 수를 줄인다 |
| 하단 탭 구성을 유지할지 | 기기 카테고리 = mobile 사용자 중 `bottom_nav_clicked` 사용자 비율과 `nav_tab` 나눔. 홈 탭은 홈 밖 화면에서 누른 것만 의미가 있어 페이지 경로로 함께 본다 | 기준값은 몇 주 쌓인 뒤 사용자가 정한다(2026-12-11). 거의 안 눌리는 탭은 순서나 자리를 다시 본다 |
| 공지 띠를 둘지 | 공지를 공개한 뒤 띠가 뜨는 14일 동안 `notice_banner_viewed` 사용자 중(띠에는 늘 가장 최근 공지 하나만 떠서 `notice_id`로 나누지 않아도 된다) `notice_banner_clicked` 비율과 `notice_banner_dismissed` 비율 | 닫기만 많고 클릭이 거의 없으면 띠 대신 공지 아이콘 표시(점)로 바꿀지 본다(2026-11-21) |
| 지도 탭을 둘지 | `/map`의 `page_view` 사용자 중 `map_place_selected` 사용자 비율, 그중 `select_content`(`content_source` = `event_map`) 사용자 비율. 분야 칩은 `map_category_changed` 사용자 비율 | 기준값은 아직 정하지 않았다. 지도 방문 사용자가 몇백 명 쌓인 뒤 사용자가 정한다(2026-11-16). `map_unavailable`이 있는 기간은 빼고 본다 |

비율이 1~5%인 지표는 노출 1,000명에서도 95% 범위가 ±1%p 안팎이다. 클릭이 10건 안팎일 때는 판단을 미룬다.
행사 수가 계절마다 달라, 축제가 몰린 달 하나로 판단하지 않고 같은 길이의 기간끼리 비교한다.

## 데이터를 읽을 때 주의할 날짜

| 값 | 믿을 수 있는 시작 | 이유 |
| --- | --- | --- |
| page_view 기반(조회수, 사용자당 조회, 페이지 경로·이전 화면) | 2026-11-07 | 2026-07-21부터 코드가 page_view를 보냈는데, 2026-11-06 20:44까지 향상된 측정의 "브라우저 기록 기반 페이지 변경"도 켜져 있어 사이트 안 이동이 두 번 기록됐다. 관리자 화면도 이때 자동 page_view로 들어갔다 |
| 상세 조회(`event_detail_viewed`)와 링크 클릭 | 2026-07 | 자동 page_view의 영향을 받지 않는다. 단 운영자 방문이 섞여 있다 |
| 주요 이벤트 수·비율 | 2026-10-25(신청), 2026-11-07(원문) | 지정한 때부터 센다 |
| 맞춤 측정기준으로 나눈 값 | 2026-11-07 | 그때 등록했다. 그 전 데이터에도 붙는지는 Google 문서에 없다 |
| 신규·재방문 사용자 | 2026-11-07 | `sokchomoa.com` 이전. GA 쿠키는 도메인마다 따로라 예전 방문자도 새 주소에서는 신규로 잡힌다 |
| 지도 탭(`/map`) 진입 | 2026-11-16 | 지도 탭을 연 날 헤더 입구 버튼 이름을 "지도"에서 "행사 지도"로 바꿨다. "지도"였던 기간은 몇 시간뿐이라 이름을 바꾸기 전후를 비교하지 않는다 |
| 탐색 분석에 쓸 수 있는 가장 오래된 날짜 | 약 2026-09 초 | 2026-11-07 전 이벤트 데이터 보관이 2개월이었고, 늘려도 지운 데이터는 돌아오지 않는다 |

과거 데이터로 탐색 분석을 만들 때는 페이지 경로가 `/admin`으로 시작하는 행을 뺀다. 이런 변경은 GA 주석(관리 → 데이터 표시 → 주석)에도 남겼다.

## 유입 경로

출처(referrer)가 넘어오지 않는 방문은 GA가 모두 Direct로 묶는다. 주소 입력·북마크·메신저 링크·홈 화면 앱이 한데 섞여,
2026-11-16 기준 신규 사용자의 약 30%가 어디서 왔는지 알 수 없었다. 그래서 2026-11-17에 아래를 더했다(`lib/analytics/acquisition.ts`).

| 방문 | 표시 | GA에서 보이는 곳 |
| --- | --- | --- |
| 공유 버튼으로 받은 링크 | 주소에 `utm_source=share&utm_medium=social` | 소스/매체 `share / social`, 채널 Organic Social |
| 홈 화면에 추가한 앱으로 열기 | manifest `start_url`에 `utm_source=homescreen&utm_medium=app` | 소스/매체 `homescreen / app`, 채널 Unassigned |
| 카카오톡·네이버 앱 등 앱 안 브라우저 | 모든 이벤트에 `in_app_browser`(`kakaotalk`, `naver`, `daum`, `instagram`, `facebook`, `line`, `band`). `gtag('config', ...)`와 각 이벤트 파라미터에 직접 붙이며 일반 브라우저는 보내지 않는다(2026-12-06: `gtag('set', ...)`은 커스텀 이벤트 파라미터를 싣지 않아 수정) | 맞춤 측정기준 `in_app_browser`. 일반 브라우저는 `(not set)` |

- 주소의 `utm_` 꼬리표는 첫 `page_view`의 `page_location`에 담아 보낸 뒤 주소창에서 지운다(`components/analytics/analytics-runtime.tsx`).
  남겨 두면 방문자가 주소를 복사해 다시 퍼뜨릴 때 꼬리표가 따라간다. 다른 쿼리와 해시는 그대로 둔다.
- 북마크와 주소 입력은 여전히 구분할 수 없다. 둘 다 출처도 꼬리표도 없다.
- 공유 버튼은 어느 앱으로 보냈는지 알 수 없어 `share` 하나로 센다. 공유 방식(공유 시트·링크 복사)은 `share` 이벤트의 `method`로 본다.
- 홈 화면 표시는 manifest를 다시 받은 뒤부터 붙는다. 이미 설치한 기기는 브라우저가 manifest를 갱신할 때까지 Direct로 남을 수 있다.
- RSS(`app/rss.xml`) 링크에는 꼬리표를 붙이지 않는다. 네이버 서치어드바이저가 RSS로 수집하므로, 검색 결과에 꼬리표 주소가 퍼질 수 있다.
- 운영자가 SNS·블로그에 직접 올리는 링크는 `?utm_source=instagram&utm_medium=social`처럼 붙이면 된다. 들어오면 주소창에서 지워진다.
- `share / social`·`homescreen / app`은 2026-11-17 배포 뒤부터 쌓인다. 그 전 기간은 모두 Direct에 들어 있다.
- 구글 검색어는 GA에 리퍼러로 오지 않는다. Search Console(`sokchomoa.com` 도메인 속성)을 2026-11-07에 연결해 보고서 → Search Console → 쿼리에서 본다. 네이버 검색어는 네이버 서치어드바이저에서 본다.

## GA4 관리자 설정

### page_view와 향상된 측정

`page_view`는 코드가 직접 보낸다(`components/analytics/analytics-runtime.tsx`). 첫 로드의 자동 전송은 `send_page_view: false`로 끄고,
경로(pathname)가 바뀔 때마다 한 번 보낸다. 이렇게 하는 이유는 관리자 화면(`/admin`)을 집계에서 빼고 이전 화면을 `page_referrer`로 남기기 위해서다.
`app/layout.tsx`에서 `AnalyticsRuntime`은 `NoticeBanner`와 본문보다 앞에 두어 `page_view`가 `notice_banner_viewed` 등 마운트 이벤트보다 먼저 나가게 하고,
집계 제외 경로(`/admin`)에서는 커스텀 이벤트도 함께 막아 `page_view` 없는 세션(`landingPage = (not set)`)이 생기지 않게 한다(2026-12-06).
검색어·정렬·진행중/마감 탭처럼 쿼리만 바뀌는 이동은 `page_view`가 아니라 `site_search_viewed`, `sort_changed`, `status_tab_changed`로 센다.

그래서 향상된 측정의 **"브라우저 기록 기반 페이지 변경"은 꺼 둔다**(2026-11-06 20:44에 껐다). 이 옵션은 `send_page_view: false`로 막히지 않아,
켜져 있으면 history 변경마다 page_view가 따로 나간다([Google: Pageviews](https://developers.google.com/analytics/devguides/collection/ga4/views)).

향상된 측정의 **사이트 검색도 꺼 두었다**(2026-11-07). 켜 두면 주소의 `q` 값이 `search_term`으로 수집될 수 있다. 스크롤, 이탈 클릭, 양식 상호작용, 동영상, 파일 다운로드는 켜져 있다.
이탈 클릭(`click`)은 원문·신청·지도·가볼만한 곳 버튼 클릭을 한 번 더 세므로 이벤트 수 합계를 볼 때 주의한다.

### 개인정보

- 이벤트 파라미터에 제보·의견 내용과 검색어 원문을 넣지 않는다.
- page_view의 주소(`page_location`, `page_referrer`)에 담긴 검색어 `q`는 코드가 `(redacted)`로 바꿔 보낸다(`lib/analytics/events.ts`). 검색 결과에서 상세로 갔다가 뒤로 오면 주소에 검색어가 남기 때문이다.
  웹 스트림의 데이터 수정(redaction)에도 이메일과 URL 쿼리 매개변수 `q`를 넣어 두었다([Google: 데이터 수정](https://support.google.com/analytics/answer/13544947)).
- GA 사용은 개인정보 처리방침(`/privacy`)에 알린다. Google Analytics 약관이 요구한다.

### 운영자·개발자 트래픽

- 로그인한 관리자 화면에 들어간 기기는 운영자 기기로 기억하고, 그 뒤 모든 GA 이벤트에 `traffic_type: "internal"`을 붙인다(`lib/analytics/internal-traffic.ts`, `app/layout.tsx`의 대기열 스크립트).
  휴대폰은 IP가 계속 바뀌어 IP 규칙만으로는 운영자를 가릴 수 없다. 브라우저 사이트 데이터를 지우면 표시가 풀린다.
- 데이터 필터 `Internal Traffic`(내부 트래픽 제외)은 2026-11-30부터 **활성**이다. 테스트 상태에서 걸린 기기가 운영자 기기(Mac·iPhone Chrome)뿐인 것을 확인하고 켰다.
  활성 필터가 뺀 데이터는 되살릴 수 없다. 그 전 기간을 볼 때는 "테스트 데이터 필터 이름" 측정기준이 `Internal Traffic`인 행을 직접 뺀다.
- 홈 화면에 추가한 앱은 브라우저와 저장 공간이 따로라 관리자 화면에 들어갈 수 없어 운영자 표시가 붙지 않는다. 운영자는 홈 화면 앱 대신 표시된 브라우저로 본다(2026-11-30 사용자 결정).
- 같은 운영자 표시가 있는 기기는 Clarity 스크립트를 아예 불러오지 않는다([clarity.md](clarity.md)).
- 데이터 필터 `Developer Traffic`(디버그 모드 이벤트 제외)은 2026-11-07부터 활성이다.

### 보관과 맞춤 측정기준

이벤트·사용자 데이터 보관 기간은 14개월(무료 속성의 최댓값)이다. 2026-11-07 전에는 기본값 2개월이었다.

아래 저카디널리티 파라미터를 이벤트 범위 맞춤 측정기준으로 등록했다(2026-11-07). 측정기준 이름은 파라미터 이름과 같게 두고, 설명에 값 목록을 적었다.
등록 뒤 보고서에 보이기까지 24~48시간이 걸린다.

- `event_category`
- `content_source`
- `link_position`
- `sort_method`
- `source_type`
- `map_method`
- `application_available`
- `status_tab`
- `result_count`
- `map_category`, `event_count`, `reason`(지도 탭, 2026-11-16 등록)
- 등록할 것(2026-11-21 출시 때): `content_type`, `place_category`, `link_type`, `select_method`, `notice_kind`, `region`·`surface`(지역 select `place_region_changed` 전용, 2026-11-22 — `select_content` 출처는 `content_source`를 본다), `place_region`(장소 상세의 지역, 2026-11-22). `place_slug`·`content_id`·`notice_id`는 값이 계속 늘어나 등록하지 않는다
- `creative_slot`(홈 배너 클릭 순서, 값이 `home_top_1`~몇 개뿐, 2026-12-09 등록). `promotion_id`·`promotion_name`은 배너마다 늘어나 등록하지 않고, 필요하면 탐색 분석에서 이벤트 파라미터로 본다
- 등록할 것(2026-12-09 홈 개편 배포 때): `home_section`, `nav_tab`(하단 탭, 2026-12-11). 홈 카드 출처는 이미 등록한 `content_source`의 새 값(`home_weekly_events`, `home_featured_places`)이라 따로 등록하지 않는다
- 행사 상세 주변 명소(2027-01-01)는 `event_category`, `result_count`, `content_source`, `link_position`, `place_category`를 재사용합니다. 장소 식별자 `item_id`의 맞춤 측정기준은 추가하지 않습니다.
- `in_app_browser`(유입 경로, 2026-11-17 등록, 2026-12-06부터 `gtag('config', ...)`·이벤트 파라미터 직접 전송으로 실제 값 수집)

`event_slug`, `place_name`, 날짜처럼 값 종류가 계속 늘어나는 항목은 등록하지 않는다. 행사 상세에서 일어난 이벤트는 모든 이벤트에 자동으로 붙는 페이지 경로로 행사를 구분한다.
불필요한 맞춤 측정기준 등록은 `(other)` 행 증가와 할당량 낭비를 만든다.

### 탐색 분석과 보고서 메뉴

판단 규칙을 바로 볼 수 있게 탐색 분석 **"속초모아 핵심 퍼널"**을 만들어 두었다(2026-11-07). 탭마다 위 판단 규칙 하나를 본다.

| 탭 | 단계 |
| --- | --- |
| 상세→원문·신청 | `event_detail_viewed` → `source_link_clicked` 또는 `application_link_clicked` |
| 주변 명소·지도 이동률 | `nearby_places_viewed` → `select_content`(`content_source` = `event_nearby_places`) 또는 `nearby_map_clicked` |
| 관련 행사 클릭률 | `related_events_viewed` → `select_content`(`content_source`에 `related_events` 포함) |
| 제보 완료율 | `page_view`(`page_location`에 `/report` 포함) → 같은 경로의 `form_start` → `event_report_submitted` |
| 의견 완료율 | 위와 같고 경로 `/feedback`, 마지막 단계 `feedback_submitted` |
| 재방문 코호트 | 첫 방문 주별, 그 뒤 주마다 다시 온 사용자 수 |

기간은 탐색 분석 왼쪽 "변수"에서 바꾼다(기본 지난 28일). 2026-11-07에 더한 이벤트를 쓰는 탭은 배포 뒤부터 숫자가 쌓인다.
운영자 방문은 내부 트래픽 필터를 활성으로 바꾼 뒤부터 빠진다.

왼쪽 보고서 메뉴(라이브러리)는 이 사이트에 맞게 줄였다(2026-11-07).
- "Business objectives" 컬렉션을 "속초모아 보고서"로 바꾸고, 전자상거래용 "판매 촉진" 주제와 리드 전용 보고서를 뺐다.
  "리드 생성" 주제에는 사용자 획득, 트래픽 획득, 방문 페이지만 남겼다. 주제 이름은 GA 편집기에서 바꿀 수 없어 그대로 두었다.
- 쓰지 않는 "데이터 가져오기" 컬렉션은 게시를 취소했다(라이브러리에 남아 있어 다시 게시할 수 있다).

### UTM

앞으로 붙일 UTM(알림, 홍보 글)은 소문자와 밑줄로 쓰고 아래 값만 쓴다. 같은 출처가 `Web_Push`, `webpush`처럼 갈라지지 않게 하기 위해서다.

| 매개변수 | 값 |
| --- | --- |
| `utm_source` | `web_push` |
| `utm_medium` | `push`(GA 기본 채널 그룹의 Mobile Push Notifications로 분류됨) |
| `utm_campaign` | 알림 종류: `weekend_digest`, `new_events`, `deadline_reminder` |
| `utm_content` | 발송 회차, 예: `weekend_digest_2026-11-14` |

## 배포 뒤 확인

E2E는 `dataLayer`로 GA에 보낼 이벤트 이름·파라미터·횟수를 확인한다(`tests/e2e/public-event-flow.spec.ts`, `tests/e2e/feedback-flow.spec.ts`, `tests/e2e/analytics-internal-traffic.spec.ts`).
GA가 받아서 어떻게 처리했는지는 배포 뒤에만 볼 수 있으므로, 측정을 바꿔 배포하면 DebugView나 실시간 보고서에서 아래를 본다.

- 상세 진입 한 번에 `event_detail_viewed`(장소는 `place_detail_viewed`)와 `page_view`가 한 번씩만 온다
- 상세에서 관련 행사 상세로 이동하면 새 상세에서 `related_events_viewed`가 다시 온다
- 사이트 안에서 이동한 뒤 `page_view`의 `page_title`이 새 화면 제목이다
- `application_available` 같은 true/false 값이 어떤 형태로 들어오는지 본다
- `/admin`에서 `page_view`가 없고, 어디에도 검색어가 없다
- 배포한 날을 GA 주석에 남긴다

참고: [GA4 권장 이벤트](https://developers.google.com/analytics/devguides/collection/ga4/reference/events), [이벤트 파라미터 설정](https://developers.google.com/analytics/devguides/collection/ga4/event-parameters), [향상된 측정](https://support.google.com/analytics/answer/9216061), [데이터 필터](https://support.google.com/analytics/answer/10108813)
