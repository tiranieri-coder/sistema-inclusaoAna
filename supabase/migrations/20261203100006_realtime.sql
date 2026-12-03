-- Migration B2-06 (Req 6 / Devolução D1): Tempo real seguro via Broadcast privado a partir do banco
-- - Nenhuma tabela do esquema `public` fica na publicação `supabase_realtime` (desativa `postgres_changes`,
--   que envia eventos vazios para `anon` e eventos DELETE com `id` para autenticados não autorizados).
-- - Gatilho nas 15 tabelas pedagógicas e de catálogos envia broadcast privado (`realtime.send`) com
--   mensagem mínima (apenas tabela, operacao, id e, quando existir, aluno_id), sem conteúdo de linha.
-- - Autorização do canal controlada por RLS em `realtime.messages`: somente `authenticated` ativo
--   em `usuarios_autorizados` pode receber (`SELECT`) em `extension = 'broadcast'` nos 15 tópicos da aplicação.
-- - Sem policy de `INSERT` (clientes nunca enviam broadcast) e sem Presence.
-- - `audit_log` e `usuarios_autorizados` ficam fora do tempo real.

-- =============================================================================
-- 1. Garante que nenhuma tabela de public permaneça na publicação supabase_realtime
-- =============================================================================
do $$
declare
  r record;
begin
  for r in
    select tablename
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
  loop
    execute format('alter publication supabase_realtime drop table public.%I', r.tablename);
  end loop;
end $$;

-- =============================================================================
-- 2. Função de gatilho: private.notificar_mudanca_realtime()
-- SECURITY DEFINER com search_path fixo vazio para gravar em realtime.messages
-- mesmo sem policy de INSERT para clientes.
-- Mensagem mínima: { tabela, operacao, id [, aluno_id] } — zero dados sensíveis.
-- =============================================================================
create or replace function private.notificar_mudanca_realtime()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_payload jsonb;
begin
  v_row := case
    when tg_op = 'DELETE' then pg_catalog.to_jsonb(old)
    else pg_catalog.to_jsonb(new)
  end;

  v_payload := pg_catalog.jsonb_build_object(
    'tabela', tg_table_name,
    'operacao', tg_op,
    'id', v_row -> 'id'
  );

  if v_row ? 'aluno_id' then
    v_payload := v_payload || pg_catalog.jsonb_build_object('aluno_id', v_row -> 'aluno_id');
  end if;

  perform realtime.send(
    v_payload,
    'mudanca',
    'tabela:' || tg_table_name,
    true
  );

  return null;
end;
$$;

revoke all on function private.notificar_mudanca_realtime() from public, anon, authenticated;
grant execute on function private.notificar_mudanca_realtime() to postgres, service_role;

comment on function private.notificar_mudanca_realtime() is
  'Envia aviso minimo (tabela, operacao, id e opcionalmente aluno_id) via Broadcast privado no topico tabela:<nome>.';

-- =============================================================================
-- 3. Vinculação dos gatilhos nas 15 tabelas acompanhadas pela interface
-- (audit_log e usuarios_autorizados permanecem fora)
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
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.notificar_mudanca_realtime()',
      v_tabela || '_notificar_mudanca_realtime',
      v_tabela
    );
  end loop;
end $$;

-- =============================================================================
-- 4. Autorização por RLS em realtime.messages
-- Nota: RLS já vem habilitado nativamente em realtime.messages pelo Supabase.
-- Apenas SELECT (receber), apenas extension = 'broadcast', apenas os 15 tópicos
-- desta aplicação e apenas usuários autorizados ativos. Sem INSERT e sem Presence.
-- =============================================================================
create policy realtime_messages_select_autorizado
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) in (
      'tabela:anos_series',
      'tabela:disciplinas',
      'tabela:deficiencias',
      'tabela:niveis_competencia',
      'tabela:alunos',
      'tabela:aluno_matriculas',
      'tabela:aluno_deficiencias',
      'tabela:paee',
      'tabela:pei',
      'tabela:estudos_caso',
      'tabela:adaptacoes',
      'tabela:avaliacoes',
      'tabela:competencias',
      'tabela:avaliacao_competencias',
      'tabela:relatorios'
    )
    and (select private.usuario_autorizado())
  );
