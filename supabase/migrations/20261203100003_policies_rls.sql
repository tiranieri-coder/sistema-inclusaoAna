-- Migration B2-03 (Req 2): Policies de Row-Level Security explícitas em todas as 17 tabelas
-- - Todas as policies restringem `to authenticated` e chamam `(select private.usuario_autorizado())`
-- - Nenhuma policy para `anon`, nenhuma `for all`, nenhuma `using (true)`
-- - `usuarios_autorizados` (Decisão 2) e `audit_log` (Decisão 3): apenas SELECT pela API
-- - Demais 15 tabelas: SELECT, INSERT, UPDATE (com USING e WITH CHECK) e DELETE

-- =============================================================================
-- 1. Tabelas somente leitura pela API (Decisões 2 e 3)
-- =============================================================================
create policy usuarios_autorizados_select_autorizado
  on public.usuarios_autorizados
  for select
  to authenticated
  using ((select private.usuario_autorizado()));

create policy audit_log_select_autorizado
  on public.audit_log
  for select
  to authenticated
  using ((select private.usuario_autorizado()));

-- =============================================================================
-- 2. Tabelas de catálogo e de negócio (acesso total para autorizado ativo)
-- =============================================================================
do $$
declare
  v_tabela text;
  v_tabelas text[] := array[
    'anos_series',
    'disciplinas',
    'deficiencias',
    'niveis_competencia',
    'alunos',
    'aluno_matriculas',
    'aluno_deficiencias',
    'paee',
    'pei',
    'estudos_caso',
    'adaptacoes',
    'avaliacoes',
    'competencias',
    'avaliacao_competencias',
    'relatorios'
  ];
begin
  foreach v_tabela in array v_tabelas loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.usuario_autorizado()))',
      v_tabela || '_select_autorizado',
      v_tabela
    );

    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select private.usuario_autorizado()))',
      v_tabela || '_insert_autorizado',
      v_tabela
    );

    execute format(
      'create policy %I on public.%I for update to authenticated using ((select private.usuario_autorizado())) with check ((select private.usuario_autorizado()))',
      v_tabela || '_update_autorizado',
      v_tabela
    );

    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select private.usuario_autorizado()))',
      v_tabela || '_delete_autorizado',
      v_tabela
    );
  end loop;
end $$;
