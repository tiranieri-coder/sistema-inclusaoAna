-- Migration 02: Catálogos estruturais e pedagógicos editáveis
-- Tabelas: anos_series, disciplinas, deficiencias, niveis_competencia
-- RLS habilitado imediatamente em todas as tabelas (sem policies nesta etapa).

-- =============================================================================
-- Tabela: anos_series
-- Catálogo de anos/séries organizados por etapa de ensino.
-- Carga inicial apenas para os anos/séries estruturais inequívocos (Fund. I, Fund. II e EM).
-- Educação Infantil inicia vazia para não inventar nomenclatura de turmas/grupos.
-- =============================================================================
create table public.anos_series (
  id uuid primary key default gen_random_uuid(),
  etapa text not null,
  nome text not null,
  ordem smallint not null,
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint anos_series_etapa_nome_key unique (etapa, nome),
  constraint anos_series_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete set null,
  constraint anos_series_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint anos_series_etapa_check
    check (etapa in ('educacao_infantil', 'fundamental_1', 'fundamental_2', 'ensino_medio')),
  constraint anos_series_nome_check
    check (btrim(nome) <> ''),
  constraint anos_series_ordem_check
    check (ordem > 0)
);

alter table public.anos_series enable row level security;

create unique index anos_series_etapa_nome_lower_uidx
  on public.anos_series (etapa, lower(btrim(nome)));

create index anos_series_etapa_ordem_idx
  on public.anos_series (etapa, ordem);

create index anos_series_ativo_ordem_idx
  on public.anos_series (ativo, ordem);

create index anos_series_criado_por_idx
  on public.anos_series (criado_por);

create index anos_series_atualizado_por_idx
  on public.anos_series (atualizado_por);

create trigger anos_series_atualizar_timestamp
  before update on public.anos_series
  for each row
  execute function public.atualizar_timestamp();

comment on table public.anos_series is
  'Catalogo de anos e series por etapa de ensino (Educacao Infantil, Fundamental I, Fundamental II e Ensino Medio).';

-- Carga estrutural inequívoca (faixa 1..10 reservada para Educação Infantil quando confirmada)
insert into public.anos_series (etapa, nome, ordem) values
  ('fundamental_1', '1º Ano', 11),
  ('fundamental_1', '2º Ano', 12),
  ('fundamental_1', '3º Ano', 13),
  ('fundamental_1', '4º Ano', 14),
  ('fundamental_1', '5º Ano', 15),
  ('fundamental_2', '6º Ano', 21),
  ('fundamental_2', '7º Ano', 22),
  ('fundamental_2', '8º Ano', 23),
  ('fundamental_2', '9º Ano', 24),
  ('ensino_medio', '1ª Série', 31),
  ('ensino_medio', '2ª Série', 32),
  ('ensino_medio', '3ª Série', 33);

-- =============================================================================
-- Tabela: disciplinas
-- Catálogo editável de disciplinas/componentes curriculares.
-- =============================================================================
create table public.disciplinas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  codigo text,
  ordem smallint not null default 1,
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint disciplinas_nome_key unique (nome),
  constraint disciplinas_codigo_key unique (codigo),
  constraint disciplinas_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete set null,
  constraint disciplinas_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint disciplinas_nome_check
    check (btrim(nome) <> ''),
  constraint disciplinas_codigo_check
    check (codigo is null or btrim(codigo) <> ''),
  constraint disciplinas_ordem_check
    check (ordem > 0)
);

alter table public.disciplinas enable row level security;

create unique index disciplinas_nome_lower_uidx
  on public.disciplinas (lower(btrim(nome)));

create index disciplinas_ativo_ordem_idx
  on public.disciplinas (ativo, ordem);

create index disciplinas_criado_por_idx
  on public.disciplinas (criado_por);

create index disciplinas_atualizado_por_idx
  on public.disciplinas (atualizado_por);

create trigger disciplinas_atualizar_timestamp
  before update on public.disciplinas
  for each row
  execute function public.atualizar_timestamp();

comment on table public.disciplinas is
  'Catalogo editavel de disciplinas/componentes curriculares atendidos pelo AEE.';

-- =============================================================================
-- Tabela: deficiencias (nome obrigatório exato)
-- Catálogo editável de deficiências, transtornos e necessidades educacionais específicas.
-- =============================================================================
create table public.deficiencias (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint deficiencias_nome_key unique (nome),
  constraint deficiencias_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete set null,
  constraint deficiencias_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint deficiencias_nome_check
    check (btrim(nome) <> '')
);

alter table public.deficiencias enable row level security;

create unique index deficiencias_nome_lower_uidx
  on public.deficiencias (lower(btrim(nome)));

create index deficiencias_ativo_nome_idx
  on public.deficiencias (ativo, nome);

create index deficiencias_criado_por_idx
  on public.deficiencias (criado_por);

create index deficiencias_atualizado_por_idx
  on public.deficiencias (atualizado_por);

create trigger deficiencias_atualizar_timestamp
  before update on public.deficiencias
  for each row
  execute function public.atualizar_timestamp();

comment on table public.deficiencias is
  'Catalogo editavel de deficiencias e necessidades educacionais especificas (dados sensiveis LGPD quando vinculados ao estudante).';

-- =============================================================================
-- Tabela: niveis_competencia
-- Escala configurável de níveis de atingimento das competências (Decisão 1).
-- Nenhum enum/check fixo e nenhum nível pré-cadastrado pelas migrations.
-- =============================================================================
create table public.niveis_competencia (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ordem smallint not null,
  descricao text,
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint niveis_competencia_nome_key unique (nome),
  constraint niveis_competencia_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete set null,
  constraint niveis_competencia_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint niveis_competencia_nome_check
    check (btrim(nome) <> ''),
  constraint niveis_competencia_ordem_check
    check (ordem >= 0)
);

alter table public.niveis_competencia enable row level security;

create unique index niveis_competencia_nome_lower_uidx
  on public.niveis_competencia (lower(btrim(nome)));

create index niveis_competencia_ativo_ordem_idx
  on public.niveis_competencia (ativo, ordem);

create index niveis_competencia_criado_por_idx
  on public.niveis_competencia (criado_por);

create index niveis_competencia_atualizado_por_idx
  on public.niveis_competencia (atualizado_por);

create trigger niveis_competencia_atualizar_timestamp
  before update on public.niveis_competencia
  for each row
  execute function public.atualizar_timestamp();

comment on table public.niveis_competencia is
  'Catalogo configuravel pela professora de AEE com a escala de niveis das competencias.';
