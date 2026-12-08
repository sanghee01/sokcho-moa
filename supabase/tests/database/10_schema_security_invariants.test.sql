-- 새로 만드는 테이블·정책·함수가 보안 불변을 빠뜨리지 않는지 카탈로그로 확인한다.
-- 누가 무엇을 할 수 있는지는 01~09가 보고, 이 파일은 스키마 전체에 공통인 조건만 본다.
-- public·private는 이 저장소가 소유한다. storage 등 Supabase 내부 스키마는 넣지 않는다.
begin;
select plan(3);

select is_empty(
  $$
    select n.nspname || '.' || c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind = 'r'
      and not c.relrowsecurity
    order by 1
  $$,
  'public·private 테이블은 RLS가 켜져 있다'
);

select is_empty(
  $$
    select n.nspname || '.' || c.relname || ' ' || p.polname
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and p.polcmd = '*'
    order by 1
  $$,
  'public·private에 for all 정책이 없다'
);

select is_empty(
  $$
    select n.nspname || '.' || p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where p.prosecdef
      and n.nspname in ('public', 'private')
      and not exists (
        select 1
        from unnest(coalesce(p.proconfig, array[]::text[])) as cfg
        where cfg like 'search_path=%'
      )
    order by 1
  $$,
  'security definer 함수는 search_path가 고정돼 있다'
);

select * from finish();
rollback;
