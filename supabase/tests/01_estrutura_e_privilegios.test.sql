begin;

create extension if not exists pgtap with schema extensions;

select plan(20);

-- 1. Todas as 17 tabelas do esquema public estão com RLS habilitado
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and rowsecurity = false),
  0,
  'Nenhuma tabela em public pode estar sem RLS'
);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and rowsecurity = true),
  17,
  'Todas as 17 tabelas em public possuem RLS ativo'
);

-- 2. Todas as 17 tabelas possuem policies explícitas; nenhuma policy para anon, nenhuma FOR ALL, nenhuma USING (true)
select is(
  (
    select count(*)::int
    from pg_tables t
    where t.schemaname = 'public'
      and not exists (
        select 1 from pg_policies p
        where p.schemaname = 'public' and p.tablename = t.tablename
      )
  ),
  0,
  'Todas as tabelas em public possuem ao menos uma policy'
);

select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and 'anon' = any(roles)),
  0,
  'Nenhuma policy em public concede acesso a anon'
);

select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and cmd = 'ALL'),
  0,
  'Nenhuma policy em public usa FOR ALL generico'
);

select is(
  (
    select count(*)::int
    from pg_policies
    where schemaname = 'public'
      and (lower(coalesce(qual, '')) in ('true', '(true)') or lower(coalesce(with_check, '')) in ('true', '(true)'))
  ),
  0,
  'Nenhuma policy em public usa USING (true) ou WITH CHECK (true)'
);

-- 3. Privilégios mínimos: anon sem nenhum privilégio em public nem na função de autorização
select is(
  has_schema_privilege('anon', 'public', 'USAGE'),
  false,
  'anon nao possui USAGE no esquema public'
);

select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'
  ),
  0,
  'anon nao possui nenhum privilegio de tabela em public'
);

select is(
  has_function_privilege('anon', 'private.usuario_autorizado()', 'EXECUTE'),
  false,
  'anon nao possui EXECUTE em private.usuario_autorizado()'
);

-- 4. Privilégios mínimos: authenticated sem TRUNCATE, REFERENCES ou TRIGGER; somente SELECT em usuarios_autorizados e audit_log
select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where table_schema = 'public'
      and grantee = 'authenticated'
      and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')
  ),
  0,
  'authenticated nao possui TRUNCATE, REFERENCES nem TRIGGER em public'
);

select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where table_schema = 'public'
      and grantee = 'authenticated'
      and table_name in ('usuarios_autorizados', 'audit_log')
      and privilege_type <> 'SELECT'
  ),
  0,
  'authenticated possui apenas SELECT em usuarios_autorizados e audit_log'
);

-- 5. Funções SECURITY DEFINER no esquema private com search_path fixo vazio
select is(
  (
    select count(*)::int
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private'
      and p.proname in ('usuario_autorizado', 'registrar_audit_log', 'notificar_mudanca_realtime')
      and p.prosecdef = true
      and 'search_path=""' = any(coalesce(p.proconfig, array[]::text[]))
  ),
  3,
  'Funcoes SECURITY DEFINER em private possuem search_path fixo vazio'
);

-- 6. Storage: bucket privado avaliacoes-adaptadas configurado corretamente
select is(
  (
    select count(*)::int
    from storage.buckets
    where id = 'avaliacoes-adaptadas'
      and public = false
      and file_size_limit = 10485760
      and allowed_mime_types @> array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
      and array_length(allowed_mime_types, 1) = 4
  ),
  1,
  'Bucket avaliacoes-adaptadas existe, e privado, limite 10 MiB e 4 tipos MIME permitidos'
);

-- 7. Realtime seguro (D1): zero tabelas de public em supabase_realtime;
--    15 gatilhos de broadcast privado; policy em realtime.messages só SELECT para authenticated (sem anon, sem INSERT)
select is(
  (select count(*)::int from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'),
  0,
  'Nenhuma tabela de public esta na publicacao supabase_realtime (postgres_changes desativado)'
);

select is(
  (
    select count(*)::int
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and not t.tgisinternal
      and t.tgname like '%_notificar_mudanca_realtime'
      and c.relname not in ('audit_log', 'usuarios_autorizados')
  ),
  15,
  'Exatamente 15 gatilhos de broadcast privado existem nas tabelas pedagogicas e de catalogos'
);

select is(
  (
    select count(*)::int
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and not t.tgisinternal
      and t.tgname like '%_notificar_mudanca_realtime'
      and c.relname in ('audit_log', 'usuarios_autorizados')
  ),
  0,
  'audit_log e usuarios_autorizados nao possuem gatilho de broadcast'
);

select is(
  (
    select count(*)::int
    from pg_policies
    where schemaname = 'realtime'
      and tablename = 'messages'
      and cmd = 'SELECT'
      and roles = array['authenticated']::name[]
  ),
  1,
  'realtime.messages possui policy SELECT exclusiva para authenticated'
);

select is(
  (
    select count(*)::int
    from pg_policies
    where schemaname = 'realtime'
      and tablename = 'messages'
      and ('anon' = any(roles) or cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
  ),
  0,
  'realtime.messages nao libera anon e nao permite INSERT/UPDATE/DELETE pelo cliente'
);

-- 8. Req 5c: ano_letivo aceita 2000 e recusa 1999 nas 9 tabelas
select is(
  (
    select count(*)::int
    from pg_constraint c
    join pg_class r on r.oid = c.conrelid
    join pg_namespace n on n.oid = r.relnamespace
    where n.nspname = 'public'
      and c.conname like '%_ano_letivo_check'
      and pg_get_constraintdef(c.oid) like '%2000%'
      and pg_get_constraintdef(c.oid) like '%2100%'
  ),
  9,
  'Todas as 9 tabelas com ano_letivo possuem limite entre 2000 e 2100'
);

-- Verifica funcionalmente inserção com ano_letivo = 2000 e recusa de 1999
do $$
declare
  v_uid uuid := gen_random_uuid();
  v_serie uuid;
begin
  insert into auth.users (id, aud, role, email)
  values (v_uid, 'authenticated', 'authenticated', 'ano2000.test@exemplo.local');
  select id into v_serie from public.anos_series where ordem = 11;

  insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo, criado_por)
  values ('Estudante Ano 2000', v_serie, 'A', 2000, v_uid);
end $$;

select throws_ok(
  $$
    insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo, criado_por)
    select 'Estudante Ano 1999', id, 'A', 1999, (select id from auth.users where email = 'ano2000.test@exemplo.local')
    from public.anos_series where ordem = 11
  $$,
  '23514',
  null,
  'ano_letivo = 1999 e recusado pela restricao CHECK'
);

select * from finish();

rollback;
