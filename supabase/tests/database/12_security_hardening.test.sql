-- 보안 점검(2026-12-14)에서 보강한 DB 함수 최소 권한, Storage 쓰기·비공개 버킷 경계,
-- private 스키마 격리, anon의 관리자 RPC 호출, 관리자 JSONB allow-list, 카탈로그 불변식을 검증한다.
begin;
select plan(36);

insert into auth.users (id, email, aud, role)
values
  ('c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1', 'sec-admin@example.com', 'authenticated', 'authenticated'),
  ('c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2', 'sec-visitor@example.com', 'authenticated', 'authenticated');
insert into public.admin_users (user_id, email)
values ('c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1', 'sec-admin@example.com');

insert into public.events (id, slug, title, category, source_name, source_url, review_status, event_start_at, published_at)
values ('00000000-0000-4000-8000-0000000012a1', 'pgtap-sec-pending', '비공개 행사', 'festival', '기관', 'https://example.com/pgtap-sec-pending', 'pending', now(), null);
insert into public.event_sources (event_id, provider, original_url)
values ('00000000-0000-4000-8000-0000000012a1', '기관', 'https://example.com/pgtap-sec-pending');
insert into public.event_occurrences (event_id, starts_at)
values ('00000000-0000-4000-8000-0000000012a1', now());
insert into public.places (id, slug, name, category, latitude, longitude, is_published)
values ('00000000-0000-4000-8000-0000000012b1', 'pgtap-sec-private-place', '비공개 장소', 'landmark', 38.2, 128.6, false);

insert into storage.objects (bucket_id, name)
values ('feedback-images', 'pgtap-sec-feedback.webp');

-- 1. 함수 최소 권한 및 search_path 고정
select ok(
  not has_function_privilege('anon', 'public.lock_event_deletion_identity_keys(text, text, text)', 'execute'),
  'anon은 내부 advisory lock 헬퍼를 실행할 수 없다'
);
select ok(
  not has_function_privilege('authenticated', 'public.lock_event_deletion_identity_keys(text, text, text)', 'execute'),
  'authenticated는 내부 advisory lock 헬퍼를 직접 실행할 수 없다'
);
select ok(
  not has_function_privilege('public', 'public.set_updated_at()', 'execute'),
  'PUBLIC은 트리거 전용 set_updated_at을 실행할 수 없다'
);
select ok(
  not has_function_privilege('anon', 'public.set_updated_at()', 'execute'),
  'anon은 트리거 전용 set_updated_at을 실행할 수 없다'
);
select ok(
  not has_function_privilege('authenticated', 'public.set_updated_at()', 'execute'),
  'authenticated는 트리거 전용 set_updated_at을 실행할 수 없다'
);
select is(
  (select proconfig from pg_proc where oid = 'public.set_updated_at()'::regprocedure),
  array['search_path=""'],
  '트리거 함수 set_updated_at은 빈 search_path로 고정돼 있다'
);

-- 2. 카탈로그 보안 불변식 확장
select is_empty(
  $$
    select n.nspname || '.' || p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where p.prosecdef
      and n.nspname in ('public', 'private')
      and not ('search_path=""' = any(coalesce(p.proconfig, array[]::text[])))
    order by 1
  $$,
  'public·private의 모든 security definer 함수는 search_path=""로 정확히 고정돼 있다'
);
select is_empty(
  $$
    select n.nspname || '.' || c.relname || ' ' || p.polname
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and 0::oid = any(p.polroles)
    order by 1
  $$,
  'public·private의 RLS 정책은 모두 to 역할을 명시하며 PUBLIC(0) 대상이 없다'
);
select is_empty(
  $$
    select n.nspname || '.' || c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind = 'r'
      and (
        has_table_privilege('anon', c.oid, 'insert')
        or has_table_privilege('anon', c.oid, 'update')
        or has_table_privilege('anon', c.oid, 'delete')
        or has_table_privilege('anon', c.oid, 'truncate')
        or has_table_privilege('anon', c.oid, 'references')
        or has_table_privilege('anon', c.oid, 'trigger')
      )
    order by 1
  $$,
  'anon은 public·private의 어떤 테이블에도 쓰기·DDL 계열 권한이 없다'
);

-- 3. private 스키마 및 테이블 직접 접근 차단
set local role anon;
select throws_ok(
  $$select * from private.public_submission_rate_limits$$,
  '42501', null,
  'anon은 private 요청 제한 테이블에 직접 접근할 수 없다'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1","role":"authenticated"}', true);
select throws_ok(
  $$select * from private.public_submission_rate_limits$$,
  '42501', null,
  '관리자 authenticated도 private 요청 제한 테이블에 직접 접근할 수 없다'
);
reset role;

set local role service_role;
select throws_ok(
  $$select * from private.public_submission_rate_limits$$,
  '42501', null,
  'service_role도 private 요청 제한 테이블에는 RPC로만 접근할 수 있다'
);
reset role;

-- 4. anon의 관리자 RPC 직접 호출 차단
set local role anon;
select throws_ok(
  $$select public.create_event_with_source('{}'::jsonb, '[]'::jsonb, now())$$,
  '42501', null,
  'anon은 create_event_with_source를 호출할 수 없다'
);
select throws_ok(
  $$select public.update_event_with_source('00000000-0000-4000-8000-0000000012a1', '{}'::jsonb, '[]'::jsonb, now())$$,
  '42501', null,
  'anon은 update_event_with_source를 호출할 수 없다'
);
select throws_ok(
  $$select public.delete_event_and_exclude('00000000-0000-4000-8000-0000000012a1', 'anon')$$,
  '42501', null,
  'anon은 delete_event_and_exclude를 호출할 수 없다'
);
select throws_ok(
  $$select public.release_event_collection_exclusion('00000000-0000-4000-8000-0000000012a1')$$,
  '42501', null,
  'anon은 release_event_collection_exclusion을 호출할 수 없다'
);
reset role;

-- 5. 관리자 권한이어도 행사 RPC JSONB allow-list 밖 컬럼(Mass Assignment)은 거부
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1","role":"authenticated"}', true);
select throws_ok(
  $$
    select public.create_event_with_source(
      jsonb_build_object(
        'slug', 'pgtap-sec-mass-create',
        'title', '주입 시도',
        'category', 'festival',
        'source_name', '기관',
        'source_url', 'https://example.com/pgtap-sec-mass-create',
        'review_status', 'published'
      ),
      '[]'::jsonb,
      now()
    )
  $$,
  '22023', null,
  'create_event_with_source는 review_status 같은 허용 목록 밖 키를 거부한다'
);
select throws_ok(
  $$
    select public.update_event_with_source(
      '00000000-0000-4000-8000-0000000012a1',
      jsonb_build_object(
        'slug', 'pgtap-sec-pending',
        'title', '주입 시도',
        'category', 'festival',
        'source_name', '기관',
        'source_url', 'https://example.com/pgtap-sec-pending',
        'view_count', 99999
      ),
      '[]'::jsonb,
      now()
    )
  $$,
  '22023', null,
  'update_event_with_source는 view_count 같은 허용 목록 밖 키를 거부한다'
);
reset role;

-- 6. admin_users 직접 쓰기 차단 (anon 및 관리자 본인 모두 불가)
set local role anon;
select throws_ok(
  $$insert into public.admin_users (user_id, email) values ('c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2', 'sec-visitor@example.com')$$,
  '42501', null,
  'anon은 admin_users에 행을 넣을 수 없다'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1","role":"authenticated"}', true);
select throws_ok(
  $$insert into public.admin_users (user_id, email) values ('c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2', 'sec-visitor@example.com')$$,
  '42501', null,
  '관리자 세션도 API로 admin_users에 새 관리자를 넣을 수 없다'
);
select throws_ok(
  $$delete from public.admin_users where user_id = 'c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1'$$,
  '42501', null,
  '관리자 세션도 API로 admin_users를 지울 수 없다'
);
reset role;

-- 7. 비공개 행사의 자식 테이블 및 비공개 장소의 anon 조회 차단
set local role anon;
select is_empty(
  $$select id from public.event_sources where event_id = '00000000-0000-4000-8000-0000000012a1'$$,
  'anon은 비공개 행사의 출처를 볼 수 없다'
);
select is_empty(
  $$select id from public.event_occurrences where event_id = '00000000-0000-4000-8000-0000000012a1'$$,
  'anon은 비공개 행사의 회차를 볼 수 없다'
);
select is_empty(
  $$select id from public.places where id = '00000000-0000-4000-8000-0000000012b1'$$,
  'anon은 비공개 장소를 볼 수 없다'
);
reset role;

-- 8. event-images Storage 쓰기·삭제 경계
set local role anon;
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-images', 'events/pgtap-anon.webp')$$,
  '42501', null,
  'anon은 event-images에 업로드할 수 없다'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2","role":"authenticated"}', true);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-images', 'events/pgtap-visitor.webp')$$,
  '42501', null,
  '비관리자 로그인 사용자는 event-images에 업로드할 수 없다'
);

select set_config('request.jwt.claims', '{"sub":"c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1","role":"authenticated"}', true);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-images', 'events/pgtap-admin.webp')$$,
  '대조군: 관리자는 event-images에 업로드할 수 있다'
);
select lives_ok(
  $$update storage.objects set metadata = '{}'::jsonb where bucket_id = 'event-images' and name = 'events/pgtap-admin.webp'$$,
  '대조군: 관리자는 event-images 메타데이터를 수정할 수 있다'
);
reset role;

-- 9. feedback-images 비공개 Storage 버킷 경계
select is(
  (select public from storage.buckets where id = 'feedback-images'),
  false,
  'feedback-images 버킷은 비공개(public = false)다'
);

set local role anon;
select is_empty(
  $$select name from storage.objects where bucket_id = 'feedback-images'$$,
  'anon은 feedback-images를 조회할 수 없다'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('feedback-images', 'pgtap-anon.webp')$$,
  '42501', null,
  'anon은 feedback-images에 직접 업로드할 수 없다'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2","role":"authenticated"}', true);
select is_empty(
  $$select name from storage.objects where bucket_id = 'feedback-images'$$,
  '비관리자 로그인 사용자는 feedback-images를 조회할 수 없다'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('feedback-images', 'pgtap-visitor.webp')$$,
  '42501', null,
  '비관리자 로그인 사용자는 feedback-images에 직접 업로드할 수 없다'
);

select set_config('request.jwt.claims', '{"sub":"c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1","role":"authenticated"}', true);
select results_eq(
  $$select name from storage.objects where bucket_id = 'feedback-images' and name = 'pgtap-sec-feedback.webp'$$,
  array['pgtap-sec-feedback.webp'],
  '대조군: 관리자는 feedback-images를 조회할 수 있다'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('feedback-images', 'pgtap-admin.webp')$$,
  '42501', null,
  '관리자 세션도 feedback-images에 직접 업로드 정책은 없다(서버 service_role만 업로드)'
);
reset role;

select results_eq(
  $$
    select p.polname::text collate "default"
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'storage'
      and c.relname = 'objects'
      and p.polcmd = 'd'
      and p.polname in ('Admins delete event images', 'Admins delete feedback images')
      and pg_get_expr(p.polqual, p.polrelid) like '%is_admin()%'
    order by 1
  $$,
  array['Admins delete event images', 'Admins delete feedback images']::text[],
  'event-images·feedback-images 삭제 정책은 관리자(is_admin) 전용으로만 정의돼 있다'
);

select * from finish();
rollback;
