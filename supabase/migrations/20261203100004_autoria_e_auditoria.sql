-- Migration B2-04 (Req 3 e Req 4): Autoria confiável e trilha de auditoria automática
-- - `private.preencher_autoria()`: impede falsificação de criado_por/criado_em/atualizado_por/atualizado_em por clientes
-- - `private.registrar_audit_log()`: grava INSERT/UPDATE/DELETE em public.audit_log (ignorando UPDATE sem mudança real)

-- =============================================================================
-- 1. Gatilho de autoria confiável (Req 3)
-- Quando há usuário autenticado (auth.uid() IS NOT NULL), força os campos de autoria e datas.
-- Quando não há usuário autenticado (seed ou painel rodando como postgres/service_role),
-- respeita os valores informados na operação.
-- =============================================================================
create or replace function private.preencher_autoria()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is not null then
    if tg_op = 'INSERT' then
      new.criado_por := v_uid;
      new.atualizado_por := v_uid;
      new.criado_em := pg_catalog.now();
      new.atualizado_em := pg_catalog.now();
    elsif tg_op = 'UPDATE' then
      new.criado_por := old.criado_por;
      new.criado_em := old.criado_em;
      new.atualizado_por := v_uid;
      new.atualizado_em := pg_catalog.now();
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.preencher_autoria() from public, anon;
grant execute on function private.preencher_autoria() to postgres, authenticated, service_role;

comment on function private.preencher_autoria() is
  'Garante preenchimento confiavel de criado_por, criado_em, atualizado_por e atualizado_em pelo banco quando ha usuario autenticado.';

-- =============================================================================
-- 2. Gatilho de auditoria automática (Req 4)
-- SECURITY DEFINER com search_path fixo para gravar em public.audit_log mesmo sem
-- permissão de escrita direta para o usuário na tabela audit_log.
-- =============================================================================
create or replace function private.registrar_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dados_anteriores jsonb;
  v_dados_novos jsonb;
  v_registro_id uuid;
begin
  if tg_op = 'INSERT' then
    v_dados_anteriores := null;
    v_dados_novos := pg_catalog.to_jsonb(new);
    v_registro_id := (v_dados_novos ->> 'id')::uuid;

  elsif tg_op = 'UPDATE' then
    v_dados_anteriores := pg_catalog.to_jsonb(old);
    v_dados_novos := pg_catalog.to_jsonb(new);

    -- Ignora UPDATE que não altera nenhuma coluna efetiva além de metadados de atualização
    if (v_dados_anteriores - 'atualizado_em' - 'atualizado_por')
       = (v_dados_novos - 'atualizado_em' - 'atualizado_por') then
      return null;
    end if;

    v_registro_id := (v_dados_novos ->> 'id')::uuid;

  elsif tg_op = 'DELETE' then
    v_dados_anteriores := pg_catalog.to_jsonb(old);
    v_dados_novos := null;
    v_registro_id := (v_dados_anteriores ->> 'id')::uuid;
  end if;

  insert into public.audit_log (
    esquema,
    tabela,
    operacao,
    registro_id,
    dados_anteriores,
    dados_novos,
    usuario_id,
    criado_em
  )
  values (
    tg_table_schema,
    tg_table_name,
    tg_op,
    v_registro_id,
    v_dados_anteriores,
    v_dados_novos,
    (select auth.uid()),
    pg_catalog.now()
  );

  return null;
end;
$$;

revoke all on function private.registrar_audit_log() from public, anon, authenticated;
grant execute on function private.registrar_audit_log() to postgres, service_role;

comment on function private.registrar_audit_log() is
  'Grava automaticamente INSERT, UPDATE (com mudanca efetiva) e DELETE em public.audit_log.';

-- =============================================================================
-- 3. Vinculação dos gatilhos em todas as 16 tabelas de public (exceto audit_log)
-- Nota: nome `<table>_preencher_autoria` executa alfabeticamente após `<table>_atualizar_timestamp` (B1),
-- assegurando a palavra final sobre autoria e timestamps antes da gravação.
-- =============================================================================
do $$
declare
  v_tabela text;
  v_tabelas text[] := array[
    'usuarios_autorizados',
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
      'create trigger %I before insert or update on public.%I for each row execute function private.preencher_autoria()',
      v_tabela || '_preencher_autoria',
      v_tabela
    );

    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.registrar_audit_log()',
      v_tabela || '_registrar_audit_log',
      v_tabela
    );
  end loop;
end $$;
