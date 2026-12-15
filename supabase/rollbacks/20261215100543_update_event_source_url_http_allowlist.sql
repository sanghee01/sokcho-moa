-- 되돌리기: supabase/migrations/20261215100543_update_event_source_url_http_allowlist.sql
-- 직전 migration(20261215082618_restrict_event_source_url_protocols.sql)의 CHECK 제약으로 복원한다.
-- 제약이 바뀌므로 이미 저장된 4개 기관 HTTP 행이 있으면 되돌리기 전에 먼저 확인한다.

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
