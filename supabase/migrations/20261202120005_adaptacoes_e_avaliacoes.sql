-- Migration 05: Adaptações realizadas e Avaliações adaptadas (Storage privado)
-- Tabelas: adaptacoes, avaliacoes
-- RLS habilitado imediatamente em todas as tabelas (sem policies nesta etapa).

-- =============================================================================
-- Tabela: adaptacoes (nome obrigatório exato)
-- Registro de adaptações pedagógicas/curriculares aplicadas a cada estudante,
-- com descrição, data, ano letivo e, quando fizer sentido, disciplina e trimestre.
-- =============================================================================
create table public.adaptacoes (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  descricao text not null,
  data_aplicacao timestamptz not null default now(),
  ano_letivo smallint not null,
  trimestre smallint,
  disciplina_id uuid,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint adaptacoes_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint adaptacoes_disciplina_id_fkey
    foreign key (disciplina_id) references public.disciplinas (id) on delete restrict,
  constraint adaptacoes_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint adaptacoes_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint adaptacoes_descricao_check
    check (btrim(descricao) <> ''),
  constraint adaptacoes_ano_letivo_check
    check (ano_letivo between 2020 and 2100),
  constraint adaptacoes_trimestre_check
    check (trimestre is null or trimestre between 1 and 3)
);

alter table public.adaptacoes enable row level security;

create index adaptacoes_aluno_ano_trimestre_idx
  on public.adaptacoes (aluno_id, ano_letivo, trimestre);

create index adaptacoes_disciplina_id_idx
  on public.adaptacoes (disciplina_id);

create index adaptacoes_ano_letivo_trimestre_idx
  on public.adaptacoes (ano_letivo, trimestre);

create index adaptacoes_criado_por_idx
  on public.adaptacoes (criado_por);

create index adaptacoes_atualizado_por_idx
  on public.adaptacoes (atualizado_por);

create trigger adaptacoes_atualizar_timestamp
  before update on public.adaptacoes
  for each row
  execute function public.atualizar_timestamp();

comment on table public.adaptacoes is
  'Adaptacoes pedagogicas realizadas por estudante, usadas tambem para compor o relatorio trimestral.';

-- =============================================================================
-- Tabela: avaliacoes (nome obrigatório exato)
-- Avaliações adaptadas (PDF ou imagem) armazenadas em bucket privado do Storage.
-- Guarda apenas o caminho relativo no bucket (nunca URL pública).
-- ON DELETE RESTRICT em aluno_id protege contra arquivos órfãos no Storage ao excluir um estudante.
-- =============================================================================
create table public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  disciplina_id uuid not null,
  ano_letivo smallint not null,
  trimestre smallint not null,
  titulo text not null,
  descricao text,
  aplicada_em timestamptz not null default now(),
  caminho_arquivo text not null,
  nome_arquivo_original text not null,
  tipo_mime text not null,
  tamanho_bytes bigint,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint avaliacoes_caminho_arquivo_key unique (caminho_arquivo),
  constraint avaliacoes_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete restrict,
  constraint avaliacoes_disciplina_id_fkey
    foreign key (disciplina_id) references public.disciplinas (id) on delete restrict,
  constraint avaliacoes_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint avaliacoes_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint avaliacoes_ano_letivo_check
    check (ano_letivo between 2020 and 2100),
  constraint avaliacoes_trimestre_check
    check (trimestre between 1 and 3),
  constraint avaliacoes_titulo_check
    check (btrim(titulo) <> ''),
  constraint avaliacoes_caminho_arquivo_check
    check (
      btrim(caminho_arquivo) <> ''
      and caminho_arquivo !~* '^https?://'
      and left(caminho_arquivo, 1) <> '/'
    ),
  constraint avaliacoes_nome_arquivo_original_check
    check (btrim(nome_arquivo_original) <> ''),
  constraint avaliacoes_tipo_mime_check
    check (tipo_mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  constraint avaliacoes_tamanho_bytes_check
    check (tamanho_bytes is null or tamanho_bytes > 0)
);

alter table public.avaliacoes enable row level security;

create index avaliacoes_aluno_ano_trimestre_idx
  on public.avaliacoes (aluno_id, ano_letivo, trimestre);

create index avaliacoes_aluno_disciplina_ano_idx
  on public.avaliacoes (aluno_id, disciplina_id, ano_letivo);

create index avaliacoes_disciplina_id_idx
  on public.avaliacoes (disciplina_id);

create index avaliacoes_ano_letivo_trimestre_idx
  on public.avaliacoes (ano_letivo, trimestre);

create index avaliacoes_criado_por_idx
  on public.avaliacoes (criado_por);

create index avaliacoes_atualizado_por_idx
  on public.avaliacoes (atualizado_por);

create trigger avaliacoes_atualizar_timestamp
  before update on public.avaliacoes
  for each row
  execute function public.atualizar_timestamp();

comment on table public.avaliacoes is
  'Historico de avaliacoes adaptadas (PDF ou imagem) em bucket privado do Storage por estudante, disciplina, ano letivo e trimestre.';
comment on column public.avaliacoes.caminho_arquivo is
  'Caminho relativo do objeto no bucket privado do Supabase Storage (ex.: <aluno_id>/<ano_letivo>/t<trimestre>/<uuid>.pdf). Nunca URL publica.';
