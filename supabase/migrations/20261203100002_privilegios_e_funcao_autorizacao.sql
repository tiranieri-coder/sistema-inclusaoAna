-- Migration B2-02 (Decisão 4 e Req 1): Esquema privado, função de autorização e privilégios mínimos
-- - Cria o esquema não exposto `private` e a função `private.usuario_autorizado()`
-- - Remove todos os privilégios de `anon` e `public` no esquema `public` (incluindo TRUNCATE, REFERENCES, TRIGGER)
-- - Concede a `authenticated` apenas SELECT/INSERT/UPDATE/DELETE onde permitido (somente SELECT em usuarios_autorizados e audit_log)
-- - Ajusta ALTER DEFAULT PRIVILEGES para que objetos futuros não nasçam abertos

-- =============================================================================
-- 1. Esquema privado (fora da lista de esquemas expostos pela Data API)
-- =============================================================================
create schema if not exists private;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

comment on schema private is
  'Esquema interno nao exposto pela Data API para funcoes de autorizacao, autoria e auditoria.';

-- =============================================================================
-- 2. Função de autorização: private.usuario_autorizado()
-- SECURITY DEFINER, STABLE, search_path fixo vazio.
-- Avalia se o usuário autenticado atual possui linha ativa em public.usuarios_autorizados.
-- =============================================================================
create or replace function private.usuario_autorizado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuarios_autorizados ua
    where ua.usuario_id = (select auth.uid())
      and ua.ativo = true
  );
$$;

revoke all on function private.usuario_autorizado() from public, anon;
grant execute on function private.usuario_autorizado() to authenticated, service_role;

comment on function private.usuario_autorizado() is
  'Retorna true se o usuario autenticado atual estiver presente e ativo em public.usuarios_autorizados.';

-- =============================================================================
-- 3. Privilégios mínimos no esquema public (Decisão 4)
-- =============================================================================
-- Schema public: anon e public sem acesso; authenticated apenas USAGE (sem CREATE)
revoke all on schema public from public, anon, authenticated;
grant usage on schema public to postgres, authenticated, service_role;

-- Limpa privilégios amplos (inclusive TRUNCATE, REFERENCES, TRIGGER) em tabelas, sequências e funções
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all routines in schema public from public, anon, authenticated;

-- Tabelas de catálogo e negócio: authenticated apenas SELECT, INSERT, UPDATE, DELETE
grant select, insert, update, delete on table
  public.anos_series,
  public.disciplinas,
  public.deficiencias,
  public.niveis_competencia,
  public.alunos,
  public.aluno_matriculas,
  public.aluno_deficiencias,
  public.paee,
  public.pei,
  public.estudos_caso,
  public.adaptacoes,
  public.avaliacoes,
  public.competencias,
  public.avaliacao_competencias,
  public.relatorios
to authenticated;

-- Decisões 2 e 3: usuarios_autorizados e audit_log são somente leitura pela API
grant select on table
  public.usuarios_autorizados,
  public.audit_log
to authenticated;

-- Funções de gatilho SECURITY INVOKER criadas na B1 precisam de EXECUTE para authenticated
grant execute on function public.atualizar_timestamp() to postgres, authenticated, service_role;
grant execute on function public.sincronizar_matricula_aluno() to postgres, authenticated, service_role;

-- =============================================================================
-- 4. Privilégios padrão (ALTER DEFAULT PRIVILEGES)
-- Garante que tabelas, sequências e funções futuras em public ou private não nasçam abertas
-- =============================================================================
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from public, anon, authenticated;

alter default privileges for role postgres in schema private
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema private
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema private
  revoke all on functions from public, anon, authenticated;

-- No Supabase local, supabase_admin também define default privileges abertos em public;
-- tratamos com bloco seguro para manter compatibilidade com ambientes gerenciados.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_admin') then
    begin
      execute 'alter default privileges for role supabase_admin in schema public revoke all on tables from public, anon, authenticated';
      execute 'alter default privileges for role supabase_admin in schema public revoke all on sequences from public, anon, authenticated';
      execute 'alter default privileges for role supabase_admin in schema public revoke all on functions from public, anon, authenticated';
    exception when insufficient_privilege then
      null;
    end;
  end if;
end $$;
