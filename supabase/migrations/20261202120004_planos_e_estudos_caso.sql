-- Migration 04: Planos anuais (PAEE e PEI) e Estudos de Caso
-- Tabelas: paee, pei, estudos_caso
-- Decisão 2: paee e pei contêm apenas colunas estruturais certas (estudante, ano letivo, autoria, datas),
-- com unicidade por (aluno_id, ano_letivo). Os campos de conteúdo do modelo da Ana Karla entrarão em migration aditiva futura (B1b).
-- RLS habilitado imediatamente em todas as tabelas (sem policies nesta etapa).

-- =============================================================================
-- Tabela: paee (nome obrigatório exato)
-- Plano de Atendimento Educacional Especializado — 1 por estudante e ano letivo.
-- =============================================================================
create table public.paee (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  ano_letivo smallint not null,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint paee_aluno_ano_letivo_key unique (aluno_id, ano_letivo),
  constraint paee_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint paee_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint paee_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint paee_ano_letivo_check
    check (ano_letivo between 2020 and 2100)
);

alter table public.paee enable row level security;

create index paee_ano_letivo_idx
  on public.paee (ano_letivo);

create index paee_criado_por_idx
  on public.paee (criado_por);

create index paee_atualizado_por_idx
  on public.paee (atualizado_por);

create trigger paee_atualizar_timestamp
  before update on public.paee
  for each row
  execute function public.atualizar_timestamp();

comment on table public.paee is
  'Plano de Atendimento Educacional Especializado (1 por estudante e ano letivo). Campos de conteudo entrarao na B1b apos recebimento do modelo oficial.';

-- =============================================================================
-- Tabela: pei (nome obrigatório exato)
-- Plano Educacional Individualizado — 1 por estudante e ano letivo.
-- =============================================================================
create table public.pei (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  ano_letivo smallint not null,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint pei_aluno_ano_letivo_key unique (aluno_id, ano_letivo),
  constraint pei_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint pei_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint pei_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint pei_ano_letivo_check
    check (ano_letivo between 2020 and 2100)
);

alter table public.pei enable row level security;

create index pei_ano_letivo_idx
  on public.pei (ano_letivo);

create index pei_criado_por_idx
  on public.pei (criado_por);

create index pei_atualizado_por_idx
  on public.pei (atualizado_por);

create trigger pei_atualizar_timestamp
  before update on public.pei
  for each row
  execute function public.atualizar_timestamp();

comment on table public.pei is
  'Plano Educacional Individualizado (1 por estudante e ano letivo). Campos de conteudo entrarao na B1b apos recebimento do modelo oficial.';

-- =============================================================================
-- Tabela: estudos_caso (nome obrigatório exato)
-- Registros cronológicos de estudo de caso por estudante, com data, autor e texto.
-- =============================================================================
create table public.estudos_caso (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  ano_letivo smallint,
  titulo text,
  texto text not null,
  data_registro timestamptz not null default now(),
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint estudos_caso_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint estudos_caso_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint estudos_caso_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint estudos_caso_ano_letivo_check
    check (ano_letivo is null or ano_letivo between 2020 and 2100),
  constraint estudos_caso_titulo_check
    check (titulo is null or btrim(titulo) <> ''),
  constraint estudos_caso_texto_check
    check (btrim(texto) <> '')
);

alter table public.estudos_caso enable row level security;

create index estudos_caso_aluno_data_idx
  on public.estudos_caso (aluno_id, data_registro desc);

create index estudos_caso_ano_letivo_idx
  on public.estudos_caso (ano_letivo);

create index estudos_caso_criado_por_idx
  on public.estudos_caso (criado_por);

create index estudos_caso_atualizado_por_idx
  on public.estudos_caso (atualizado_por);

create trigger estudos_caso_atualizar_timestamp
  before update on public.estudos_caso
  for each row
  execute function public.atualizar_timestamp();

comment on table public.estudos_caso is
  'Registros datados de estudo de caso por estudante, com autor (criado_por) e conteudo textual.';
