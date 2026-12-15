-- 행사 원문 URL(events.source_url, event_sources.original_url) HTTP 예외 허용 대상을 실제 HTTP 전용 속초 공식·준공식 기관 4곳으로 갱신하고,
-- 디코드 시 공백뿐인 쿼리 식별자(%20, +, %09, %0a~%0d, %c2%a0)와 이중 슬래시 경로(//) 우회를 DB 레벨에서도 차단한다(2026-12-15).
-- - 속초문화관광재단(sokchocf.or.kr)은 2026-12-15 SSL 인증서 발급으로 HTTPS가 동작하므로 HTTP 예외에서 제거한다.
-- - 허용 HTTP 도메인(정확 일치, 각 www. 포함): sc1365.or.kr(속초시자원봉사센터), sokchosports.com(속초시체육회),
--   happysokcho.org(속초시사회복지협의회), sokcho21.kr(속초시지속가능발전협의회).
-- - 그누보드 상세 식별자 wr_id를 추가한다.
-- 되돌리기: supabase/rollbacks/20261215100543_update_event_source_url_http_allowlist.sql
--
-- 운영 적용 전 확인(읽기 전용): 기존 행 중 최종 제약을 어기는 URL이 0건인지 먼저 확인한다.
--   select id, slug, source_url
--   from public.events
--   where not (
--     strpos(source_url, chr(92)) = 0
--     and (
--       source_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
--       or source_url ~* '^http://(?:www\.)?(?:sc1365\.or\.kr|sokchosports\.com|happysokcho\.org|sokcho21\.kr)(?::80)?(?:/[^/?#[:space:]]+)+/?\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid|wr_id)=(?!(?:\+|%20|%09|%0[a-d]|%c2%a0)*(?:&|#|$))[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
--     )
--   );
--
--   select id, event_id, original_url
--   from public.event_sources
--   where not (
--     strpos(original_url, chr(92)) = 0
--     and (
--       original_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
--       or original_url ~* '^http://(?:www\.)?(?:sc1365\.or\.kr|sokchosports\.com|happysokcho\.org|sokcho21\.kr)(?::80)?(?:/[^/?#[:space:]]+)+/?\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid|wr_id)=(?!(?:\+|%20|%09|%0[a-d]|%c2%a0)*(?:&|#|$))[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
--     )
--   );

alter table public.events
  drop constraint if exists events_source_url_allowed_protocol,
  add constraint events_source_url_allowed_protocol check (
    strpos(source_url, chr(92)) = 0
    and (
      source_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
      or source_url ~* '^http://(?:www\.)?(?:sc1365\.or\.kr|sokchosports\.com|happysokcho\.org|sokcho21\.kr)(?::80)?(?:/[^/?#[:space:]]+)+/?\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid|wr_id)=(?!(?:\+|%20|%09|%0[a-d]|%c2%a0)*(?:&|#|$))[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
    )
  );

alter table public.event_sources
  drop constraint if exists event_sources_original_url_allowed_protocol,
  add constraint event_sources_original_url_allowed_protocol check (
    strpos(original_url, chr(92)) = 0
    and (
      original_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
      or original_url ~* '^http://(?:www\.)?(?:sc1365\.or\.kr|sokchosports\.com|happysokcho\.org|sokcho21\.kr)(?::80)?(?:/[^/?#[:space:]]+)+/?\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid|wr_id)=(?!(?:\+|%20|%09|%0[a-d]|%c2%a0)*(?:&|#|$))[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
    )
  );
