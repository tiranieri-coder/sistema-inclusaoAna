-- Migration 07: Registro de relatórios trimestrais e anuais gerados
-- Tabela: relatorios
-- RLS habilitado imediatamente (sem policies nesta etapa).

-- =============================================================================
-- Tabela: relatorios (nome obrigatório exato)
-- Histórico de cada relatório trimestral ou anual gerado para um estudante.
-- Guarda o retrato (snapshot jsonb) dos dados consolidados no momento da geração;
-- a estrutura exata do conteúdo será consolidada na Fase 3 (tarefa B4).
-- =============================================================================
create table public.relatorios (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  tipo text not null,
  ano_letivo smallint not null,
  trimestre smallint,
  dados_retrato jsonb not null default '{}'::jsonb,
  observacoes text,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint relatorios_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint relatorios_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint relatorios_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint relatorios_tipo_check
    check (tipo in ('trimestral', 'anual')),
  constraint relatorios_ano_letivo_check
    check (ano_letivo between 2020 and 2100),
  constraint relatorios_trimestre_check
    check (trimestre is null or trimestre between 1 and 3),
  constraint relatorios_tipo_trimestre_check
    check (
      (tipo = 'trimestral' and trimestre is not null)
      or (tipo = 'anual' and trimestre is null)
    ),
  constraint relatorios_dados_retrato_object_check
    check (jsonb_typeof(dados_retrato) = 'object')
);

alter table public.relatorios enable row level security;

create index relatorios_aluno_ano_tipo_trimestre_idx
  on public.relatorios (aluno_id, ano_letivo, tipo, trimestre);

create index relatorios_ano_letivo_tipo_idx
  on public.relatorios (ano_letivo, tipo);

create index relatorios_criado_por_idx
  on public.relatorios (criado_por);

create index relatorios_atualizado_por_idx
  on public.relatorios (atualizado_por);

create trigger relatorios_atualizar_timestamp
  before update on public.relatorios
  for each row
  execute function public.atualizar_timestamp();

comment on table public.relatorios is
  'Registro de cada relatorio trimestral ou anual gerado para o estudante, incluindo retrato (jsonb) dos dados utilizados.';
