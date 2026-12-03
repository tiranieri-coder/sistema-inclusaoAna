-- Migration 03: Estudantes, histórico de enturmação por ano letivo e vínculo com deficiências
-- Tabelas: alunos, aluno_matriculas, aluno_deficiencias
-- Função utilitária: sincronizar_matricula_aluno()
-- RLS habilitado imediatamente em todas as tabelas (sem policies nesta etapa).

-- =============================================================================
-- Tabela: alunos (nome obrigatório exato)
-- Cadastro do estudante acompanhado pelo AEE, com sua enturmação vigente.
-- O histórico de ano/série e turma a cada ano letivo é preservado em aluno_matriculas.
-- =============================================================================
create table public.alunos (
  id uuid primary key default gen_random_uuid(),
  nome_completo text not null,
  ano_serie_id uuid not null,
  turma text not null,
  ano_letivo smallint not null,
  observacoes text,
  ativo boolean not null default true,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint alunos_ano_serie_id_fkey
    foreign key (ano_serie_id) references public.anos_series (id) on delete restrict,
  constraint alunos_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint alunos_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint alunos_nome_completo_check
    check (btrim(nome_completo) <> ''),
  constraint alunos_turma_check
    check (btrim(turma) <> ''),
  constraint alunos_ano_letivo_check
    check (ano_letivo between 2020 and 2100)
);

alter table public.alunos enable row level security;

create index alunos_ano_serie_id_idx
  on public.alunos (ano_serie_id);

create index alunos_ano_letivo_ano_serie_turma_idx
  on public.alunos (ano_letivo, ano_serie_id, turma);

create index alunos_ativo_nome_idx
  on public.alunos (ativo, nome_completo);

create index alunos_criado_por_idx
  on public.alunos (criado_por);

create index alunos_atualizado_por_idx
  on public.alunos (atualizado_por);

create trigger alunos_atualizar_timestamp
  before update on public.alunos
  for each row
  execute function public.atualizar_timestamp();

comment on table public.alunos is
  'Estudantes atendidos pelo AEE. Guarda a enturmacao vigente; mudancas entre anos letivos ficam preservadas em aluno_matriculas.';

-- =============================================================================
-- Tabela: aluno_matriculas
-- Histórico de enturmação (ano/série + turma) de cada estudante por ano letivo.
-- Permite consultar relatórios, competências e avaliações de anos anteriores sabendo
-- exatamente em qual ano/série e turma o estudante estava naquele ano letivo.
-- =============================================================================
create table public.aluno_matriculas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  ano_letivo smallint not null,
  ano_serie_id uuid not null,
  turma text not null,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint aluno_matriculas_aluno_ano_letivo_key unique (aluno_id, ano_letivo),
  constraint aluno_matriculas_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint aluno_matriculas_ano_serie_id_fkey
    foreign key (ano_serie_id) references public.anos_series (id) on delete restrict,
  constraint aluno_matriculas_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint aluno_matriculas_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null,
  constraint aluno_matriculas_ano_letivo_check
    check (ano_letivo between 2020 and 2100),
  constraint aluno_matriculas_turma_check
    check (btrim(turma) <> '')
);

alter table public.aluno_matriculas enable row level security;

create index aluno_matriculas_ano_serie_id_idx
  on public.aluno_matriculas (ano_serie_id);

create index aluno_matriculas_ano_letivo_ano_serie_idx
  on public.aluno_matriculas (ano_letivo, ano_serie_id);

create index aluno_matriculas_criado_por_idx
  on public.aluno_matriculas (criado_por);

create index aluno_matriculas_atualizado_por_idx
  on public.aluno_matriculas (atualizado_por);

create trigger aluno_matriculas_atualizar_timestamp
  before update on public.aluno_matriculas
  for each row
  execute function public.atualizar_timestamp();

comment on table public.aluno_matriculas is
  'Historico anual de enturmacao (etapa/ano_serie e turma) por estudante e ano letivo.';

-- Gatilho que registra/atualiza automaticamente o histórico de enturmação ao criar ou mudar ano/turma em alunos
create or replace function public.sincronizar_matricula_aluno()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.aluno_matriculas (
    aluno_id,
    ano_letivo,
    ano_serie_id,
    turma,
    criado_por,
    atualizado_por
  )
  values (
    new.id,
    new.ano_letivo,
    new.ano_serie_id,
    new.turma,
    coalesce(new.atualizado_por, new.criado_por),
    new.atualizado_por
  )
  on conflict (aluno_id, ano_letivo) do update
    set ano_serie_id = excluded.ano_serie_id,
        turma = excluded.turma,
        atualizado_por = coalesce(excluded.atualizado_por, public.aluno_matriculas.atualizado_por),
        atualizado_em = pg_catalog.now();

  return new;
end;
$$;

revoke all on function public.sincronizar_matricula_aluno() from public;
grant execute on function public.sincronizar_matricula_aluno() to postgres, authenticated, service_role;

create trigger alunos_sincronizar_matricula
  after insert or update of ano_letivo, ano_serie_id, turma on public.alunos
  for each row
  execute function public.sincronizar_matricula_aluno();

comment on function public.sincronizar_matricula_aluno() is
  'Mantem aluno_matriculas sincronizada ao inserir ou atualizar ano_letivo, ano_serie_id ou turma em alunos, preservando anos anteriores.';

-- =============================================================================
-- Tabela: aluno_deficiencias
-- Relação N:N entre estudantes e deficiências/necessidades específicas.
-- Um estudante pode ter uma ou mais necessidades registradas.
-- =============================================================================
create table public.aluno_deficiencias (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  deficiencia_id uuid not null,
  observacoes text,
  criado_por uuid not null default auth.uid(),
  atualizado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint aluno_deficiencias_aluno_deficiencia_key unique (aluno_id, deficiencia_id),
  constraint aluno_deficiencias_aluno_id_fkey
    foreign key (aluno_id) references public.alunos (id) on delete cascade,
  constraint aluno_deficiencias_deficiencia_id_fkey
    foreign key (deficiencia_id) references public.deficiencias (id) on delete restrict,
  constraint aluno_deficiencias_criado_por_fkey
    foreign key (criado_por) references auth.users (id) on delete restrict,
  constraint aluno_deficiencias_atualizado_por_fkey
    foreign key (atualizado_por) references auth.users (id) on delete set null
);

alter table public.aluno_deficiencias enable row level security;

create index aluno_deficiencias_deficiencia_id_idx
  on public.aluno_deficiencias (deficiencia_id);

create index aluno_deficiencias_criado_por_idx
  on public.aluno_deficiencias (criado_por);

create index aluno_deficiencias_atualizado_por_idx
  on public.aluno_deficiencias (atualizado_por);

create trigger aluno_deficiencias_atualizar_timestamp
  before update on public.aluno_deficiencias
  for each row
  execute function public.atualizar_timestamp();

comment on table public.aluno_deficiencias is
  'Vinculo N:N entre alunos e deficiencias/necessidades especificas (dados sensiveis LGPD).';
