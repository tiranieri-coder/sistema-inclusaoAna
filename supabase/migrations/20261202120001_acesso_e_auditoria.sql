-- Migration 01: Controle de acesso e trilha de auditoria
-- Tabelas: usuarios_autorizados, audit_log
-- Função utilitária: atualizar_timestamp()
-- RLS habilitado imediatamente em todas as tabelas (sem policies nesta etapa: acesso negado por padrão).

-- Função utilitária para manter atualizado_em sincronizado em operações de UPDATE
create or replace function public.atualizar_timestamp()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.atualizado_em = pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.atualizar_timestamp() from public;
grant execute on function public.atualizar_timestamp() to postgres, authenticated, service_role;

comment on function public.atualizar_timestamp() is
  'Atualiza automaticamente a coluna atualizado_em com o horario atual (timestamptz) antes de qualquer UPDATE.';

-- =============================================================================
-- Tabela: usuarios_autorizados
-- Quem pode acessar a plataforma (Ana Karla e equipe de TI), sem papéis:
-- quem está ativo nesta tabela terá acesso total via RLS (tarefa B2).
-- =============================================================================
create table public.usuarios_autorizados (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null,
  nome_exibicao text not null,
  email text not null,
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint usuarios_autorizados_usuario_id_key unique (usuario_id),
  constraint usuarios_autorizados_usuario_id_fkey
    foreign key (usuario_id) references auth.users (id) on delete cascade,
  constraint usuarios_autorizados_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete set null,
  constraint usuarios_autorizados_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint usuarios_autorizados_nome_exibicao_check
    check (btrim(nome_exibicao) <> ''),
  constraint usuarios_autorizados_email_check
    check (btrim(email) <> '' and position('@' in email) > 1)
);

alter table public.usuarios_autorizados enable row level security;

create index usuarios_autorizados_usuario_ativo_idx
  on public.usuarios_autorizados (usuario_id)
  where ativo = true;

create index usuarios_autorizados_email_lower_idx
  on public.usuarios_autorizados (lower(btrim(email)));

create index usuarios_autorizados_criado_por_idx
  on public.usuarios_autorizados (criado_por);

create index usuarios_autorizados_atualizado_por_idx
  on public.usuarios_autorizados (atualizado_por);

create trigger usuarios_autorizados_atualizar_timestamp
  before update on public.usuarios_autorizados
  for each row
  execute function public.atualizar_timestamp();

comment on table public.usuarios_autorizados is
  'Lista fechada de usuarios do Supabase Auth autorizados a acessar a plataforma (acesso total, sem papeis).';
comment on column public.usuarios_autorizados.usuario_id is
  'Chave estrangeira 1:1 para auth.users(id). Excluir a conta de autenticacao remove a autorizacao em cascata.';
comment on column public.usuarios_autorizados.ativo is
  'Permite suspender o acesso imediatamente sem apagar o historico de autoria do usuario.';

-- =============================================================================
-- Tabela: audit_log
-- Trilha de auditoria LGPD: quem criou, alterou ou excluiu o quê e quando.
-- Os gatilhos de preenchimento automatico serao criados na tarefa B2.
-- =============================================================================
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  esquema text not null default 'public',
  tabela text not null,
  operacao text not null,
  registro_id uuid,
  dados_anteriores jsonb,
  dados_novos jsonb,
  usuario_id uuid default auth.uid(),
  criado_em timestamptz not null default now(),

  constraint audit_log_usuario_id_fkey
    foreign key (usuario_id) references auth.users (id) on delete set null,
  constraint audit_log_esquema_check
    check (btrim(esquema) <> ''),
  constraint audit_log_tabela_check
    check (btrim(tabela) <> ''),
  constraint audit_log_operacao_check
    check (operacao in ('INSERT', 'UPDATE', 'DELETE')),
  constraint audit_log_dados_coerentes_check
    check (
      (operacao = 'INSERT' and dados_anteriores is null and dados_novos is not null)
      or (operacao = 'UPDATE' and dados_anteriores is not null and dados_novos is not null)
      or (operacao = 'DELETE' and dados_anteriores is not null and dados_novos is null)
    )
);

alter table public.audit_log enable row level security;

create index audit_log_tabela_registro_id_idx
  on public.audit_log (tabela, registro_id);

create index audit_log_usuario_id_idx
  on public.audit_log (usuario_id);

create index audit_log_criado_em_idx
  on public.audit_log (criado_em desc);

comment on table public.audit_log is
  'Registro imutavel de auditoria (LGPD) de criacoes, alteracoes e exclusoes nas tabelas da plataforma.';
