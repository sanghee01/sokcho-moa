# 운영 설정

코드 밖(Vercel·Google·네이버·Supabase 대시보드)에 있는 운영 설정과, 코드가 쓰지 않아 보여도 지우면 안 되는 것입니다.
저장소만 봐서는 알 수 없어 여기 모읍니다. 대시보드 설정은 사용자가 바꿉니다.

## 도메인과 리다이렉트

- 운영 주소는 `https://sokchomoa.com`(www 없음)입니다. 도메인과 DNS는 Vercel에 있습니다.
- `www.sokchomoa.com`과 예전 주소 `sokcho-moa.vercel.app`은 Vercel Domains 설정으로 `sokchomoa.com`에 301 리다이렉트합니다.
  네이버가 301을 권장해 308 대신 씁니다. 예전 주소로 들어오는 검색·북마크가 있어 리다이렉트를 계속 둡니다.
- Vercel 환경 변수 `NEXT_PUBLIC_SITE_URL`은 `https://sokchomoa.com`(Production·Preview)입니다. 변수 설명은 [.env.example](../.env.example)에 있습니다.
  Vercel은 `NEXT_PUBLIC_` 변수를 Secret 종류로 둘 수 없어서, Secret으로 남은 변수의 값을 바꿀 때는 지우고 다시 만듭니다.

## 검색 등록 확인 (지우지 않음)

| 무엇 | 위치 | 쓰는 곳 |
| --- | --- | --- |
| `google-site-verification` TXT 레코드 | Vercel DNS | Google Search Console 도메인 속성 `sc-domain:sokchomoa.com` 소유 확인 |
| `public/naverce3e11dd45db060a38922399b84bb9bf.html` | 저장소 | 네이버 서치어드바이저 `sokchomoa.com` 소유 확인 |
| `public/navere29191746271345f8f423a2ccfad68d2.html` | 저장소 | 네이버 서치어드바이저 예전 주소 `sokcho-moa.vercel.app` 소유 확인 |

- 두 html은 코드 어디에서도 부르지 않지만, 지우면 네이버가 사이트 소유를 다시 확인하지 못합니다.
- GA4 웹 스트림 주소는 `https://sokchomoa.com`이고, Search Console은 `sc-domain:sokchomoa.com` 하나만 연결합니다(스트림당 하나).
  GA4 설정 기록은 [analytics-events.md의 GA4 관리자 설정](analytics-events.md#ga4-관리자-설정)에 있습니다.

## Supabase Auth

- Site URL은 `https://sokchomoa.com`입니다. 관리자 로그인은 이메일·비밀번호라 Redirect URL은 비워 둡니다.

## 장소 좌표 찾기

`data/venues.json`(장소 사전)의 좌표 규칙은 그 파일의 `description`이 원본입니다. OpenStreetMap에 없는 시설은 네이버 지도 장소에서 좌표를 가져옵니다.

- 장소 id는 네이버 지도 화면(`https://map.naver.com/p/search/<이름>`)에서 확인하고, 좌표와 도로명주소는 그 장소의 요약 정보(`/p/api/place/summary/<id>`)에서 읽습니다.
  `coordinates.sourceUrl`에는 `https://map.naver.com/p/entry/place/<id>`를 남깁니다.
- 캡차를 요구하는 네이버 검색 API(`/p/api/search/allSearch`)는 쓰지 않고, 캡차를 우회하지 않습니다.
