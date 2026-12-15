-- 되돌리기: supabase/migrations/20261215082618_restrict_event_source_url_protocols.sql
-- CHECK 제약만 제거하므로 저장된 행사·출처 데이터는 사라지지 않는다.

alter table public.events
  drop constraint if exists events_source_url_allowed_protocol;

alter table public.event_sources
  drop constraint if exists event_sources_original_url_allowed_protocol;
