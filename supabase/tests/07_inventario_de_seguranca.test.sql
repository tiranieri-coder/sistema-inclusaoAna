begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

-- =============================================================================
-- 1. Todas as tabelas de `public` (e `private`, se existirem) têm RLS ligado
--    e ao menos uma policy explícita (sem citar tabelas pelo nome).
-- =============================================================================
select is(
  (
    select coalesce(array_agg(n.nspname || '.' || c.relname order by n.nspname, c.relname), array[]::text[])
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity
  ),
  array[]::text[],
  'Nenhuma tabela em public ou private pode existir sem RLS habilitado'
);

select is(
  (
    select coalesce(array_agg(n.nspname || '.' || c.relname order by n.nspname, c.relname), array[]::text[])
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind in ('r', 'p')
      and not exists (
        select 1
        from pg_policy pol
        where pol.polrelid = c.oid
      )
  ),
  array[]::text[],
  'Toda tabela em public ou private possui ao menos uma policy explicita'
);

-- =============================================================================
-- 2. `anon` não tem nenhum privilégio em esquemas, tabelas/visões, sequências
--    ou funções/procedures de `public` ou `private` (direto ou herdado de PUBLIC).
-- =============================================================================
select is(
  (
    select coalesce(array_agg(n.nspname::text order by n.nspname), array[]::text[])
    from pg_namespace n
    where n.nspname in ('public', 'private')
      and (
        has_schema_privilege('anon', n.oid, 'USAGE')
        or has_schema_privilege('anon', n.oid, 'CREATE')
      )
  ),
  array[]::text[],
  'anon nao possui USAGE nem CREATE nos esquemas public e private'
);

select is(
  (
    select coalesce(array_agg(n.nspname || '.' || c.relname order by n.nspname, c.relname), array[]::text[])
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and case
        when c.relkind in ('r', 'p', 'v', 'm', 'f') then
          has_table_privilege(
            'anon',
            c.oid,
            'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN'
          )
        else false
      end
  ),
  array[]::text[],
  'anon nao possui nenhum privilegio em tabela, visao ou tabela externa de public ou private'
);

select is(
  (
    select coalesce(array_agg(n.nspname || '.' || c.relname order by n.nspname, c.relname), array[]::text[])
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and case
        when c.relkind in ('r', 'p', 'v', 'm', 'f') then
          has_any_column_privilege(
            'anon',
            c.oid,
            'SELECT, INSERT, UPDATE, REFERENCES'
          )
        else false
      end
  ),
  array[]::text[],
  'anon nao possui nenhum privilegio de coluna em tabela, visao ou tabela externa de public ou private'
);

select is(
  (
    select coalesce(array_agg(n.nspname || '.' || c.relname order by n.nspname, c.relname), array[]::text[])
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind = 'S'
      and case
        when c.relkind = 'S' then
          has_sequence_privilege('anon', c.oid, 'USAGE, SELECT, UPDATE')
        else false
      end
  ),
  array[]::text[],
  'anon nao possui nenhum privilegio em sequencia de public ou private'
);

select is(
  (
    select coalesce(
      array_agg(
        n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
        order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)
      ),
      array[]::text[]
    )
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  array[]::text[],
  'anon nao possui EXECUTE em nenhuma funcao ou procedure de public ou private'
);

-- =============================================================================
-- 3. Nenhuma policy para `anon` ou `public` (PUBLIC) em tabelas de `public`
--    (ou `private`), nem condição trivial sempre verdadeira.
-- =============================================================================
select is(
  (
    select coalesce(
      array_agg(p.schemaname || '.' || p.tablename || ':' || p.policyname order by p.schemaname, p.tablename, p.policyname),
      array[]::text[]
    )
    from pg_policies p
    where p.schemaname in ('public', 'private')
      and (
        'anon'::name = any(p.roles)
        or 'public'::name = any(p.roles)
      )
  ),
  array[]::text[],
  'Nenhuma policy em public ou private e destinada a anon ou public (PUBLIC)'
);

select is(
  (
    select coalesce(
      array_agg(p.schemaname || '.' || p.tablename || ':' || p.policyname order by p.schemaname, p.tablename, p.policyname),
      array[]::text[]
    )
    from pg_policies p
    where p.schemaname in ('public', 'private')
      and (
        regexp_replace(lower(btrim(coalesce(p.qual, ''))), '^\(+|\)+$', '', 'g') = 'true'
        or regexp_replace(lower(btrim(coalesce(p.with_check, ''))), '^\(+|\)+$', '', 'g') = 'true'
      )
  ),
  array[]::text[],
  'Nenhuma policy em public ou private usa USING (true) ou WITH CHECK (true)'
);

-- =============================================================================
-- 4. Nenhuma função/procedure SECURITY DEFINER no esquema exposto `public`, e
--    toda rotina SECURITY DEFINER em `public` ou `private` possui `search_path`
--    fixo configurado em `proconfig`.
-- =============================================================================
select is(
  (
    select coalesce(
      array_agg(
        n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
        order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)
      ),
      array[]::text[]
    )
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef = true
  ),
  array[]::text[],
  'Nenhuma rotina SECURITY DEFINER pode existir no esquema exposto public'
);

select is(
  (
    select coalesce(
      array_agg(
        n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
        order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)
      ),
      array[]::text[]
    )
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prosecdef = true
      and not exists (
        select 1
        from unnest(coalesce(p.proconfig, array[]::text[])) as cfg
        where cfg like 'search_path=%'
      )
  ),
  array[]::text[],
  'Toda rotina SECURITY DEFINER em public ou private possui search_path fixo'
);

-- =============================================================================
-- 5. Toda tabela de `public` (exceto `audit_log`) possui gatilho ativo
--    AFTER INSERT OR UPDATE OR DELETE FOR EACH ROW sem filtro WHEN apontando
--    para `private.registrar_audit_log()`, e `storage.objects` mantém o gatilho
--    ativo de auditoria de exclusão.
-- =============================================================================
select is(
  (
    select coalesce(array_agg(c.relname::text order by c.relname), array[]::text[])
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relname <> 'audit_log'
      and not exists (
        select 1
        from pg_trigger t
        where t.tgrelid = c.oid
          and not t.tgisinternal
          and t.tgenabled <> 'D'
          and t.tgqual is null
          and (t.tgtype & 66) = 0
          and (t.tgtype & 1) = 1
          and (t.tgtype & 28) = 28
          and t.tgfoid = 'private.registrar_audit_log()'::regprocedure
      )
  ),
  array[]::text[],
  'Toda tabela em public (exceto audit_log) possui gatilho ativo AFTER INSERT/UPDATE/DELETE para private.registrar_audit_log()'
);

select is(
  (
    select count(*)::int
    from pg_trigger t
    where t.tgrelid = 'storage.objects'::regclass
      and not t.tgisinternal
      and t.tgenabled <> 'D'
      and (t.tgtype & 66) = 0
      and (t.tgtype & 1) = 1
      and (t.tgtype & 8) = 8
      and t.tgfoid = 'private.registrar_exclusao_storage_avaliacoes()'::regprocedure
  ),
  1,
  'storage.objects mantem gatilho ativo AFTER DELETE para private.registrar_exclusao_storage_avaliacoes()'
);

-- =============================================================================
-- 6. Nenhum bucket público em `storage.buckets`.
-- =============================================================================
select is(
  (
    select coalesce(array_agg(b.id order by b.id), array[]::text[])
    from storage.buckets b
    where b.public is true
  ),
  array[]::text[],
  'Nenhum bucket em storage.buckets pode ser publico'
);

-- =============================================================================
-- 7. A publicação `supabase_realtime` não expõe nenhuma tabela (nem puballtables).
-- =============================================================================
select is(
  (
    select coalesce(array_agg(item order by item), array[]::text[])
    from (
      select pt.schemaname || '.' || pt.tablename as item
      from pg_publication_tables pt
      where pt.pubname = 'supabase_realtime'
      union all
      select 'ALL_TABLES'
      from pg_publication pub
      where pub.pubname = 'supabase_realtime'
        and pub.puballtables is true
    ) as expostas
  ),
  array[]::text[],
  'A publicacao supabase_realtime nao contem nenhuma tabela'
);

select * from finish();

rollback;
