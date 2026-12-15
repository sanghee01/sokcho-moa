-- 행사 원문 URL(events.source_url, event_sources.original_url)의 프로토콜·호스트 정책을 DB 제약으로 강제한다(2026-12-15).
-- - 기본은 HTTPS만 허용한다(authority에 userinfo(@), 공백, 역슬래시 불가).
-- - HTTPS(443) 연결이 거부되는 검증된 공식 기관(sokchocf.or.kr, www.sokchocf.or.kr)에 한해
--   기본 포트(80) + 비루트 경로 + 행사 상세 쿼리 식별자가 있는 HTTP URL만 예외 허용한다.
-- - 미검증 일반 도메인의 HTTP, 호스트 접미사·후행 점·userinfo·비표준 포트 우회는 DB 레벨에서도 차단한다.
-- 되돌리기: supabase/rollbacks/20261215082618_restrict_event_source_url_protocols.sql
--
-- 운영 적용 전 확인(읽기 전용): 기존 행 중 새 제약을 어기는 URL이 0건인지 먼저 확인한다.
--   select id, slug, source_url
--   from public.events
--   where not (
--     strpos(source_url, chr(92)) = 0
--     and (
--       source_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
--       or source_url ~* '^http://(?:www\.)?sokchocf\.or\.kr(?::80)?/[^/?#[:space:]][^?#[:space:]]*\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid)=[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
--     )
--   );
--
--   select id, event_id, original_url
--   from public.event_sources
--   where not (
--     strpos(original_url, chr(92)) = 0
--     and (
--       original_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
--       or original_url ~* '^http://(?:www\.)?sokchocf\.or\.kr(?::80)?/[^/?#[:space:]][^?#[:space:]]*\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid)=[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
--     )
--   );

alter table public.events
  drop constraint if exists events_source_url_allowed_protocol,
  add constraint events_source_url_allowed_protocol check (
    strpos(source_url, chr(92)) = 0
    and (
      source_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
      or source_url ~* '^http://(?:www\.)?sokchocf\.or\.kr(?::80)?/[^/?#[:space:]][^?#[:space:]]*\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid)=[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
    )
  );

alter table public.event_sources
  drop constraint if exists event_sources_original_url_allowed_protocol,
  add constraint event_sources_original_url_allowed_protocol check (
    strpos(original_url, chr(92)) = 0
    and (
      original_url ~* '^https://[^:/?#@[:space:]]+(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
      or original_url ~* '^http://(?:www\.)?sokchocf\.or\.kr(?::80)?/[^/?#[:space:]][^?#[:space:]]*\?(?:[^#[:space:]]*&)?(?:fstvlcntntsid|eventseq|articleseq|contentseq|pseq|eduno|idx|ntt_id|destid)=[^&#[:space:]]+(?:&[^#[:space:]]*)?(?:#[^[:space:]]*)?$'
    )
  );
