-- Migration 06: Competências esperadas do ano e níveis alcançados por estudante
-- Tabelas: competencias, avaliacao_competencias
-- RLS habilitado imediatamente em todas as tabelas (sem policies nesta etapa).

-- =============================================================================
-- Tabela: competencias (nome obrigatório exato)
-- Competências esperadas por ano/série e disciplina.
-- =============================================================================
create table public.competencias (
  id uuid primary key default gen_random_uuid(),
  ano_serie_id uuid not null,
  disciplina_id uuid not null,
  codigo text,
  descricao text not null,
  ordem smallint not null default 1,
  ativo boolean not null default true,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint competencias_ano_serie_id_fkey
    foreign key (ano_serie_id) references public.anos_series (id) on delete restrict,
  constraint competencias_disciplina_id_fkey
    foreign key (disciplina_id) references public.disciplinas (id) on delete restrict,
  constraint competencias_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint competencias_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint competencias_codigo_check
    check (codigo is null or btrim(codigo) <> ''),
  constraint competencias_descricao_check
    check (btrim(descricao) <> ''),
  constraint competencias_ordem_check
    check (ordem > 0)
);

alter table public.competencias enable row level security;

create unique index competencias_ano_disciplina_codigo_uidx
  on public.competencias (ano_serie_id, disciplina_id, lower(btrim(codigo)))
  where codigo is not null;

create index competencias_ano_serie_disciplina_ordem_idx
  on public.competencias (ano_serie_id, disciplina_id, ordem);

create index competencias_disciplina_id_idx
  on public.competencias (disciplina_id);

create index competencias_criado_por_idx
  on public.competencias (criado_por);

create index competencias_atualizado_por_idx
  on public.competencias (atualizado_por);

create trigger competencias_atualizar_timestamp
  before update on public.competencias
  for each row
  execute function public.atualizar_timestamp();

comment on table public.competencias is
  'Competencias curriculares esperadas por ano/serie e disciplina.';

-- =============================================================================
-- Tabela: avaliacao_competencias (nome obrigatório exato)
-- Nível alcançado por estudante em cada competência, por ano letivo e trimestre,
-- referenciando o catálogo configurável niveis_competencia.
-- =============================================================================
create table public.avaliacao_competencias (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  competencia_id uuid not null,
  ano_letivo smallint not null,
  trimestre smallint not null,
  nivel_id uuid not null,
  observacao text,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint avaliacao_competencias_unica_por_trimestre
    unique (aluno_id, competencia_id, ano_letivo, trimestre),
  constraint avaliacao_competencias_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint avaliacao_competencias_competencia_id_fkey
    foreign key (competencia_id) references public.competencias (id) on delete restrict,
  constraint avaliacao_competencias_nivel_id_fkey
    foreign key (nivel_id) references public.niveis_competencia (id) on delete restrict,
  constraint avaliacao_competencias_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint avaliacao_competencias_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint avaliacao_competencias_ano_letivo_check
    check (ano_letivo between 2020 and 2100),
  constraint avaliacao_competencias_trimestre_check
    check (trimestre between 1 and 3)
);

alter table public.avaliacao_competencias enable row level security;

create index avaliacao_competencias_aluno_ano_trimestre_idx
  on public.avaliacao_competencias (aluno_id, ano_letivo, trimestre);

create index avaliacao_competencias_competencia_id_idx
  on public.avaliacao_competencias (competencia_id);

create index avaliacao_competencias_nivel_id_idx
  on public.avaliacao_competencias (nivel_id);

create index avaliacao_competencias_criado_por_idx
  on public.avaliacao_competencias (criado_por);

create index avaliacao_competencias_atualizado_por_idx
  on public.avaliacao_competencias (atualizado_por);

create trigger avaliacao_competencias_atualizar_timestamp
  before update on public.avaliacao_competencias
  for each row
  execute function public.atualizar_timestamp();

comment on table public.avaliacao_competencias is
  'Registro do nivel alcancado por estudante em cada competencia por ano letivo e trimestre, medindo evolucao e eficacia das adaptacoes.';
