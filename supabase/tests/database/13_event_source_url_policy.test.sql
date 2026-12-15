-- 행사 원문 URL(events.source_url, event_sources.original_url)의 DB 프로토콜·호스트 제약 확인.
-- HTTPS와 HTTP 전용 속초 공식·준공식 기관 4곳(sc1365.or.kr, sokchosports.com, happysokcho.org, sokcho21.kr)의
-- 행사 상세 URL만 허용하고, HTTP sokchocf.or.kr·미검증 HTTP·대표 홈·목록·공백 인코딩 식별자·이중 슬래시·
-- 호스트 우회·userinfo·비표준 포트를 모두 거부하는지 검사한다.
begin;
select plan(42);

insert into auth.users (id, email, aud, role)
values ('12121212-1212-4121-8121-121212121212', 'url-policy-admin@example.com', 'authenticated', 'authenticated');
insert into public.admin_users (user_id, email)
values ('12121212-1212-4121-8121-121212121212', 'url-policy-admin@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"12121212-1212-4121-8121-121212121212","role":"authenticated"}', true);

-- 허용 사례: 4개 HTTP 전용 공식·준공식 기관 상세 URL + HTTPS
select isnt(
  (select public.create_event_with_source(
    '{"slug":"pgtap-sc1365-http","title":"속초시자원봉사센터 HTTP 행사","category":"experience","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )),
  null,
  '속초시자원봉사센터 HTTP 행사 상세 URL을 등록할 수 있다'
);

select lives_ok(
  $$select public.update_event_with_source(
    (select id from public.events where slug = 'pgtap-sc1365-http'),
    '{"slug":"pgtap-sc1365-http","title":"속초시자원봉사센터 HTTP 행사 수정","category":"experience","audiences":["all"],"schedule_mode":"continuous","performer_people":[],"performer_groups":[],"is_featured":false,"source_name":"속초시자원봉사센터","source_url":"http://sc1365.or.kr:80/programs/user/community/notice/readnum.asp?idx=1308"}'::jsonb,
    '[]'::jsonb,
    now()
  )$$,
  '기본 포트 80이 명시된 허용 공식 기관 HTTP 상세 URL로 수정할 수 있다'
);

select isnt(
  (select public.create_event_with_source(
    '{"slug":"pgtap-sokchosports-http","title":"속초시체육회 HTTP 행사","category":"other","source_name":"속초시체육회","source_url":"http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452"}'::jsonb
  )),
  null,
  '속초시체육회 그누보드 wr_id HTTP 행사 상세 URL을 등록할 수 있다'
);

select lives_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-happysokcho-http","title":"속초시사회복지협의회 HTTP 행사","category":"other","source_name":"속초시사회복지협의회","source_url":"http://www.happysokcho.org/bbs/board.php?bo_table=notice&wr_id=10"}'::jsonb
  )$$,
  '속초시사회복지협의회 HTTP 행사 상세 URL을 등록할 수 있다'
);

select lives_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-sokcho21-http","title":"속초시지속가능발전협의회 HTTP 행사","category":"other","source_name":"속초시지속가능발전협의회","source_url":"http://www.sokcho21.kr/bbs/board.php?bo_table=notice&wr_id=10"}'::jsonb
  )$$,
  '속초시지속가능발전협의회 HTTP 행사 상세 URL을 등록할 수 있다'
);

select lives_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-sokchocf-https","title":"속초문화관광재단 HTTPS 행사","category":"performance","source_name":"속초문화관광재단","source_url":"https://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431"}'::jsonb
  )$$,
  '속초문화관광재단 HTTPS 행사 상세 URL을 등록할 수 있다'
);

-- 삭제 후 재수집 제외(tombstone) 호환 확인: idx(sc1365)와 wr_id(sokchosports) 모두
select is(
  (select public.delete_event_and_exclude((select id from public.events where slug = 'pgtap-sc1365-http'), 'pgTAP')),
  'pgtap-sc1365-http',
  '속초시자원봉사센터 HTTP 행사를 삭제 RPC로 지울 수 있다'
);

select ok(
  public.is_event_collection_excluded(null, 'http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1308', '1308'),
  '속초시자원봉사센터(idx) 삭제 후 재수집 제외(tombstone)가 정상 동작한다'
);

select is(
  (select public.delete_event_and_exclude((select id from public.events where slug = 'pgtap-sokchosports-http'), 'pgTAP')),
  'pgtap-sokchosports-http',
  '속초시체육회 HTTP 행사를 삭제 RPC로 지울 수 있다'
);

select ok(
  public.is_event_collection_excluded(null, 'http://www.sokchosports.com/bbs/board.php?wr_id=452&bo_table=notice', ''),
  '속초시체육회(wr_id) 삭제 후 정규화 URL 기준 재수집 제외(tombstone)가 정상 동작한다'
);

select is(
  public.extract_event_source_external_id('http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452'),
  '452',
  'DB extract_event_source_external_id가 그누보드 wr_id를 추출한다'
);

select ok(
  public.is_event_collection_excluded(null, 'http://sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452', ''),
  'www.를 제거한 같은 bo_table·wr_id URL도 재수집 제외(tombstone)로 차단한다'
);

select ok(
  public.is_event_collection_excluded(null, 'http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452&page=1', ''),
  'page=1 등 부가 쿼리가 붙은 같은 bo_table·wr_id URL도 재수집 제외(tombstone)로 차단한다'
);

select ok(
  not public.is_event_collection_excluded(null, 'http://www.sokchosports.com/bbs/board.php?bo_table=gallery&wr_id=452', ''),
  'bo_table이 다른 게시판의 같은 wr_id는 재수집 제외로 오차단하지 않는다'
);

select throws_like(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-sokchosports-recollect","title":"삭제된 행사 재수집 시도","category":"other","source_name":"속초시체육회","source_url":"http://sokchosports.com/bbs/board.php?bo_table=notice&wr_id=452&page=1"}'::jsonb
  )$$,
  'event_collection_excluded%',
  '삭제된 그누보드 행사(www 제거·page 쿼리 추가)의 재등록은 RPC에서 차단한다'
);

select lives_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-sokchosports-gallery","title":"다른 게시판 같은 wr_id 행사","category":"other","source_name":"속초시체육회","source_url":"http://www.sokchosports.com/bbs/board.php?bo_table=gallery&wr_id=452"}'::jsonb
  )$$,
  '다른 bo_table(gallery)의 같은 wr_id 행사는 정상 등록할 수 있다'
);

select lives_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-https-at-path","title":"경로에 @가 있는 HTTPS 행사","category":"other","source_name":"공식 기관","source_url":"https://example.com/events/@sokcho/2026"}'::jsonb
  )$$,
  'authority가 아닌 경로에 @가 있는 HTTPS URL은 계속 허용한다'
);

-- 거부 사례: 미검증 HTTP 및 HTTPS 지원 기관(sokcho.go.kr, sokchocf.or.kr)의 HTTP 다운그레이드
select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-http-generic","title":"미검증 HTTP","category":"other","source_name":"기관","source_url":"http://example.com/events/1?articleSeq=1"}'::jsonb
  )$$,
  '23514', null,
  '미검증 일반 도메인의 HTTP URL은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-http-sokcho","title":"HTTPS 기관 다운그레이드","category":"other","source_name":"속초시청","source_url":"http://www.sokcho.go.kr/sc/event/program?eventSeq=669"}'::jsonb
  )$$,
  '23514', null,
  'HTTPS 지원 기관(sokcho.go.kr)의 HTTP URL은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-http-sokchocf","title":"속초문화관광재단 HTTP","category":"performance","source_name":"속초문화관광재단","source_url":"http://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431"}'::jsonb
  )$$,
  '23514', null,
  'HTTPS 전환된 속초문화관광재단(sokchocf.or.kr)의 HTTP URL은 차단한다'
);

-- 거부 사례: 허용 도메인의 대표 홈·목록·빈 식별자·공백 인코딩 식별자
select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-sc1365-home","title":"대표 홈","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr/"}'::jsonb
  )$$,
  '23514', null,
  '허용 도메인의 대표 홈(/)은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-sc1365-root-q","title":"루트 쿼리","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr/?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  '허용 도메인의 루트 경로 쿼리는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-sokchosports-list","title":"목록","category":"other","source_name":"속초시체육회","source_url":"http://www.sokchosports.com/bbs/board.php?bo_table=notice"}'::jsonb
  )$$,
  '23514', null,
  '허용 도메인의 상세 식별자 없는 목록 URL은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-empty-id","title":"빈 식별자","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx="}'::jsonb
  )$$,
  '23514', null,
  '빈 상세 식별자(idx=)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-pct20-id","title":"%20 식별자","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=%20"}'::jsonb
  )$$,
  '23514', null,
  '공백 인코딩 식별자(idx=%20)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-plus-id","title":"+ 식별자","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=+"}'::jsonb
  )$$,
  '23514', null,
  '공백 인코딩 식별자(idx=+)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-mixed-space-id","title":"+%20+ 식별자","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=+%20+"}'::jsonb
  )$$,
  '23514', null,
  '혼합 공백 인코딩 식별자(idx=+%20+)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-wrid-pct20","title":"wr_id %20","category":"other","source_name":"속초시체육회","source_url":"http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=%20"}'::jsonb
  )$$,
  '23514', null,
  '공백 인코딩 식별자(wr_id=%20)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-wrid-plus","title":"wr_id +","category":"other","source_name":"속초시체육회","source_url":"http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=+"}'::jsonb
  )$$,
  '23514', null,
  '공백 인코딩 식별자(wr_id=+)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-wrid-tab","title":"wr_id %09","category":"other","source_name":"속초시체육회","source_url":"http://www.sokchosports.com/bbs/board.php?bo_table=notice&wr_id=%09"}'::jsonb
  )$$,
  '23514', null,
  '탭 인코딩 식별자(wr_id=%09)는 차단한다'
);

-- 거부 사례: 이중 슬래시 경로(//) 우회
select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-double-slash-lead","title":"선두 이중 슬래시","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr//programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  '경로 선두 이중 슬래시(//)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-double-slash-mid","title":"중간 이중 슬래시","category":"other","source_name":"속초시체육회","source_url":"http://www.sokchosports.com/bbs//board.php?bo_table=notice&wr_id=452"}'::jsonb
  )$$,
  '23514', null,
  '경로 중간 이중 슬래시(//)는 차단한다'
);

-- 거부 사례: 호스트 접미사·서브도메인·후행 점·userinfo·비표준 포트·위험 프로토콜 우회
select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-suffix","title":"접미사 우회","category":"other","source_name":"기관","source_url":"http://evilsc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  '호스트 접미사 우회(evilsc1365.or.kr)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-subdomain","title":"서브도메인 우회","category":"other","source_name":"기관","source_url":"http://sub.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  '미검증 서브도메인(sub.sc1365.or.kr)은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-trailing-dot","title":"후행 점 우회","category":"other","source_name":"기관","source_url":"http://sc1365.or.kr./programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  'FQDN 후행 점(sc1365.or.kr.)은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-userinfo-spoof","title":"userinfo 우회","category":"other","source_name":"기관","source_url":"http://sc1365.or.kr@evil.com/programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  'userinfo 호스트 위장(sc1365.or.kr@evil.com)은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-userinfo-http","title":"userinfo HTTP","category":"other","source_name":"기관","source_url":"http://user:pass@www.sc1365.or.kr/programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  '허용 도메인의 userinfo 포함 HTTP URL은 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-userinfo-https","title":"userinfo HTTPS","category":"other","source_name":"기관","source_url":"https://user:pass@example.com/events/1"}'::jsonb
  )$$,
  '23514', null,
  'HTTPS URL에서도 authority userinfo는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-port","title":"비표준 포트","category":"other","source_name":"속초시자원봉사센터","source_url":"http://www.sc1365.or.kr:8080/programs/user/community/notice/readnum.asp?idx=1307"}'::jsonb
  )$$,
  '23514', null,
  '허용 도메인의 비표준 포트(:8080)는 차단한다'
);

select throws_ok(
  $$select public.create_event_with_source(
    '{"slug":"pgtap-bad-js","title":"위험 프로토콜","category":"other","source_name":"기관","source_url":"javascript:alert(1)"}'::jsonb
  )$$,
  '22023', null,
  '위험 프로토콜(javascript:)은 차단한다'
);

-- event_sources 테이블 직접 쓰기에도 동일한 제약이 적용되는지 확인
select throws_ok(
  $$insert into public.event_sources (event_id, provider, original_url)
    values (
      (select id from public.events where slug = 'pgtap-happysokcho-http'),
      '기관',
      'http://sokchocf.or.kr/sokchocf/community/notice?articleSeq=4431'
    )$$,
  '23514', null,
  'event_sources 직접 insert에서도 비허용 HTTP URL은 차단한다'
);

select lives_ok(
  $$insert into public.event_sources (event_id, provider, original_url)
    values (
      (select id from public.events where slug = 'pgtap-happysokcho-http'),
      '속초시사회복지협의회',
      'http://www.happysokcho.org/bbs/board.php?bo_table=notice&wr_id=11'
    )$$,
  'event_sources 직접 insert에서 허용 공식 기관 HTTP 상세 URL은 저장할 수 있다'
);

reset role;
select * from finish();
rollback;
