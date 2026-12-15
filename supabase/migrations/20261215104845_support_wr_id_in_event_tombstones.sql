-- 그누보드 게시판(속초시체육회·속초시사회복지협의회·속초시지속가능발전협의회 등)의 wr_id와 bo_table을
-- 삭제 행사 재수집 제외(tombstone) 식별자에 반영한다(2026-12-15).
-- - extract_event_source_external_id: 쿼리 키 목록에 'wr_id' 추가.
-- - event_source_namespace: 쿼리 키 목록에 'wr_id' 추가, 게시판 스코프 키 목록에 'bo_table' 추가.
--   wr_id는 게시판(bo_table)마다 번호가 독립적이므로 host 전역 namespace(event_source_global_namespace)에는 넣지 않는다.
-- 되돌리기: supabase/rollbacks/20261215104845_support_wr_id_in_event_tombstones.sql

create or replace function public.extract_event_source_external_id(p_source_url text)
returns text
language plpgsql
immutable
strict
parallel safe
security invoker
set search_path = ''
as $$
declare
  source_without_fragment text := split_part(p_source_url, '#', 1);
  raw_query text;
  external_id text;
  path_value text;
begin
  if source_without_fragment !~* '^https?://' then
    return null;
  end if;

  if strpos(source_without_fragment, '?') > 0 then
    raw_query := substring(source_without_fragment from strpos(source_without_fragment, '?') + 1);

    select parsed_query.query_value
    into external_id
    from (
      select
        lower(public.decode_event_url_component(split_part(query_part, '=', 1), true))
          as query_key,
        nullif(btrim(public.decode_event_url_component(
          case
            when strpos(query_part, '=') = 0 then ''
            else substring(query_part from strpos(query_part, '=') + 1)
          end,
          true
        )), '') as query_value,
        part_order
      from unnest(string_to_array(raw_query, '&'))
        with ordinality as query_parts(query_part, part_order)
    ) as parsed_query
    where parsed_query.query_key in (
      'fstvlcntntsid',
      'eventseq',
      'articleseq',
      'contentseq',
      'pseq',
      'eduno',
      'idx',
      'ntt_id',
      'destid',
      'wr_id'
    )
      and parsed_query.query_value is not null
    order by parsed_query.part_order
    limit 1;
  end if;

  if external_id is not null then
    return external_id;
  end if;

  path_value := substring(
    split_part(source_without_fragment, '?', 1)
    from '/(?:post|movie)/([^/]+)/?$'
  );
  if nullif(btrim(path_value), '') is not null then
    return nullif(btrim(public.decode_event_url_component(path_value, false)), '');
  end if;

  path_value := substring(
    split_part(source_without_fragment, '?', 1)
    from '/([^/]+[.](?:avif|gif|jpe?g|png|webp))$'
  );
  return nullif(btrim(public.decode_event_url_component(path_value, false)), '');
end;
$$;

create or replace function public.event_source_namespace(p_source_url text)
returns text
language plpgsql
immutable
strict
parallel safe
security invoker
set search_path = ''
as $$
declare
  normalized_url text := public.normalize_event_source_url(p_source_url);
  source_without_fragment text := split_part(p_source_url, '#', 1);
  raw_query text;
  namespace_host text;
  external_id_key text;
  board_scope text;
  source_path text;
  raw_source_path text;
begin
  if normalized_url is null then
    return null;
  end if;

  namespace_host := lower(split_part(split_part(normalized_url, '://', 2), '/', 1));
  namespace_host := regexp_replace(namespace_host, '^www[.]', '', 'i');
  source_path := split_part(split_part(normalized_url, '?', 1), '://', 2);
  if strpos(source_path, '/') > 0 then
    source_path := substring(source_path from strpos(source_path, '/'));
  else
    source_path := '/';
  end if;
  source_path := coalesce(nullif(source_path, ''), '/');
  if length(source_path) > 1 then
    source_path := regexp_replace(source_path, '/+$', '');
  end if;

  raw_source_path := split_part(split_part(source_without_fragment, '?', 1), '://', 2);
  if strpos(raw_source_path, '/') > 0 then
    raw_source_path := substring(raw_source_path from strpos(raw_source_path, '/'));
  else
    raw_source_path := '/';
  end if;

  if strpos(source_without_fragment, '?') > 0 then
    raw_query := substring(source_without_fragment from strpos(source_without_fragment, '?') + 1);

    select lower(public.decode_event_url_component(split_part(query_part, '=', 1), true))
    into external_id_key
    from unnest(string_to_array(raw_query, '&'))
      with ordinality as query_parts(query_part, part_order)
    where lower(public.decode_event_url_component(split_part(query_part, '=', 1), true)) in (
      'fstvlcntntsid',
      'eventseq',
      'articleseq',
      'contentseq',
      'pseq',
      'eduno',
      'idx',
      'ntt_id',
      'destid',
      'wr_id'
    )
      and nullif(btrim(public.decode_event_url_component(
        case
          when strpos(query_part, '=') = 0 then ''
          else substring(query_part from strpos(query_part, '=') + 1)
        end,
        true
      )
      ), '') is not null
    order by part_order
    limit 1;

    -- Generic board counters such as idx/ntt_id/wr_id can restart in different boards that
    -- share one endpoint. Retain a board discriminator when the source provides one.
    select lower(public.decode_event_url_component(split_part(query_part, '=', 1), true))
      || '=' || btrim(public.decode_event_url_component(
        substring(query_part from strpos(query_part, '=') + 1),
        true
      ))
    into board_scope
    from unnest(string_to_array(raw_query, '&'))
      with ordinality as query_parts(query_part, part_order)
    where lower(public.decode_event_url_component(split_part(query_part, '=', 1), true))
      in ('bbsid', 'bbs_id', 'bbsidx', 'bbs_idx', 'bo_table')
      and strpos(query_part, '=') > 0
      and nullif(btrim(public.decode_event_url_component(
        substring(query_part from strpos(query_part, '=') + 1),
        true
      )), '') is not null
    order by part_order
    limit 1;
  end if;

  if external_id_key is not null then
    return namespace_host || ':path:' || source_path || ':query:' || external_id_key
      || case when board_scope is null then '' else ':scope:' || board_scope end;
  end if;
  if raw_source_path ~* '/post/[^/]+/?$' then
    return namespace_host || ':path:' || regexp_replace(source_path, '/[^/]+/?$', '');
  end if;
  if raw_source_path ~* '/movie/[^/]+/?$' then
    return namespace_host || ':path:' || regexp_replace(source_path, '/[^/]+/?$', '');
  end if;
  if raw_source_path ~* '[.](avif|gif|jpe?g|png|webp)$' then
    return namespace_host || ':file:' || regexp_replace(source_path, '/[^/]+$', '');
  end if;

  return namespace_host || ':path:' || source_path;
end;
$$;

revoke all on function public.extract_event_source_external_id(text) from public, anon, authenticated, service_role;
revoke all on function public.event_source_namespace(text) from public, anon, authenticated, service_role;
grant execute on function public.extract_event_source_external_id(text) to authenticated;
grant execute on function public.event_source_namespace(text) to authenticated;
