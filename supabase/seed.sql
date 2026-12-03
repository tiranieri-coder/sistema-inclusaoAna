-- ============================================================================
-- seed.sql — DADOS FICTÍCIOS, SOMENTE PARA O AMBIENTE LOCAL.
-- NUNCA aplicar em produção (nunca usar --include-seed).
-- Todos os nomes, e-mails e textos abaixo são inventados.
-- ============================================================================

-- Trava de segurança: só roda em banco local vazio.
do $$
begin
  if exists (select 1 from auth.users) or exists (select 1 from public.alunos) then
    raise exception 'seed.sql só pode rodar em banco local vazio';
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 2. Quatro usuários fictícios no Auth (sem senha; entram pelo link mágico)
-- ----------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000001', 'authenticated', 'authenticated', 'professora.ficticia@exemplo.test', '', now(),
  '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', now(), now());

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001',
  jsonb_build_object('sub', '00000000-0000-4000-a000-000000000001', 'email', 'professora.ficticia@exemplo.test', 'email_verified', true, 'phone_verified', false),
  'email', now(), now());

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000002', 'authenticated', 'authenticated', 'tecnico.ficticio@exemplo.test', '', now(),
  '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', now(), now());

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
values ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000002',
  jsonb_build_object('sub', '00000000-0000-4000-a000-000000000002', 'email', 'tecnico.ficticio@exemplo.test', 'email_verified', true, 'phone_verified', false),
  'email', now(), now());

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000003', 'authenticated', 'authenticated', 'inativa.ficticia@exemplo.test', '', now(),
  '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', now(), now());

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
values ('00000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000003',
  jsonb_build_object('sub', '00000000-0000-4000-a000-000000000003', 'email', 'inativa.ficticia@exemplo.test', 'email_verified', true, 'phone_verified', false),
  'email', now(), now());

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000004', 'authenticated', 'authenticated', 'sem.acesso@exemplo.test', '', now(),
  '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', now(), now());

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
values ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000004',
  jsonb_build_object('sub', '00000000-0000-4000-a000-000000000004', 'email', 'sem.acesso@exemplo.test', 'email_verified', true, 'phone_verified', false),
  'email', now(), now());

-- ----------------------------------------------------------------------------
-- 3. usuarios_autorizados (o U4 fica de fora de propósito)
-- ----------------------------------------------------------------------------
insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email, ativo, criado_por) values
  ('00000000-0000-4000-a000-000000000001', 'Professora Fictícia', 'professora.ficticia@exemplo.test', true, '00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002', 'Técnico Fictício', 'tecnico.ficticio@exemplo.test', true, '00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000003', 'Pessoa Inativa Fictícia', 'inativa.ficticia@exemplo.test', false, '00000000-0000-4000-a000-000000000001');

-- ----------------------------------------------------------------------------
-- 4. anos_series (1 linha a mais, de exemplo)
-- ----------------------------------------------------------------------------
insert into public.anos_series (etapa, nome, ordem, criado_por) values
  ('educacao_infantil', 'Turma de exemplo (Educação Infantil)', 1, '00000000-0000-4000-a000-000000000001');

-- ----------------------------------------------------------------------------
-- 5. disciplinas
-- ----------------------------------------------------------------------------
insert into public.disciplinas (nome, codigo, ordem, criado_por) values
  ('Língua Portuguesa', 'PORT', 1, '00000000-0000-4000-a000-000000000001'),
  ('Matemática', 'MAT', 2, '00000000-0000-4000-a000-000000000001'),
  ('Ciências', 'CIE', 3, '00000000-0000-4000-a000-000000000001'),
  ('História', 'HIS', 4, '00000000-0000-4000-a000-000000000001'),
  ('Geografia', 'GEO', 5, '00000000-0000-4000-a000-000000000001');

-- ----------------------------------------------------------------------------
-- 6. deficiencias
-- ----------------------------------------------------------------------------
insert into public.deficiencias (nome, ativo, criado_por) values
  ('Transtorno do Espectro Autista (TEA)', true, '00000000-0000-4000-a000-000000000001'),
  ('TDAH', true, '00000000-0000-4000-a000-000000000001'),
  ('Deficiência intelectual', true, '00000000-0000-4000-a000-000000000001'),
  ('Dislexia', true, '00000000-0000-4000-a000-000000000001'),
  ('Baixa visão', true, '00000000-0000-4000-a000-000000000001'),
  ('Necessidade de exemplo desativada', false, '00000000-0000-4000-a000-000000000001');

-- ----------------------------------------------------------------------------
-- 7. niveis_competencia
-- ----------------------------------------------------------------------------
insert into public.niveis_competencia (nome, ordem, descricao, criado_por) values
  ('Nível de exemplo 1', 1, 'Exemplo para testes. A escala real será definida pela professora.', '00000000-0000-4000-a000-000000000001'),
  ('Nível de exemplo 2', 2, 'Exemplo para testes. A escala real será definida pela professora.', '00000000-0000-4000-a000-000000000001'),
  ('Nível de exemplo 3', 3, 'Exemplo para testes. A escala real será definida pela professora.', '00000000-0000-4000-a000-000000000001');

-- ----------------------------------------------------------------------------
-- 8. alunos (id fixo; o E4 entra em 2025, no 5º Ano)
-- ----------------------------------------------------------------------------
insert into public.alunos (id, nome_completo, ano_serie_id, turma, ano_letivo, ativo, criado_por)
select v.id::uuid, v.nome_completo, (select a.id from public.anos_series a where a.nome = v.serie),
       v.turma, v.ano_letivo::smallint, v.ativo, '00000000-0000-4000-a000-000000000001'
from (values
  ('10000000-0000-4000-a000-000000000001', 'Alice Exemplo Fictícia', '1º Ano', 'A', 2026, true),
  ('10000000-0000-4000-a000-000000000002', 'Bento Teste Fictício', '3º Ano', 'A', 2026, true),
  ('10000000-0000-4000-a000-000000000003', 'Cecília Amostra Fictícia', '3º Ano', 'B', 2026, true),
  ('10000000-0000-4000-a000-000000000004', 'João Fictício de Araújo', '5º Ano', 'A', 2025, true),
  ('10000000-0000-4000-a000-000000000005', 'Érica Modelo Fictícia', '9º Ano', 'B', 2026, true),
  ('10000000-0000-4000-a000-000000000006', 'Otávio Ensaio Fictício', '1ª Série', 'A', 2026, true),
  ('10000000-0000-4000-a000-000000000007', 'Íris Exemplo Fictícia', 'Turma de exemplo (Educação Infantil)', 'Manhã', 2026, true),
  ('10000000-0000-4000-a000-000000000008', 'Zeca Arquivado Fictício', '5º Ano', 'A', 2026, false)
) as v(id, nome_completo, serie, turma, ano_letivo, ativo);

-- ----------------------------------------------------------------------------
-- 9. Histórico de um ano para o outro (E4): passa para 2026, 6º Ano, turma A
-- ----------------------------------------------------------------------------
update public.alunos
   set ano_letivo = 2026,
       ano_serie_id = (select a.id from public.anos_series a where a.nome = '6º Ano'),
       turma = 'A'
 where id = '10000000-0000-4000-a000-000000000004';

-- ----------------------------------------------------------------------------
-- 10. aluno_deficiencias
-- ----------------------------------------------------------------------------
insert into public.aluno_deficiencias (aluno_id, deficiencia_id, criado_por)
select v.aluno_id::uuid, (select d.id from public.deficiencias d where d.nome = v.deficiencia),
       '00000000-0000-4000-a000-000000000001'
from (values
  ('10000000-0000-4000-a000-000000000001', 'Transtorno do Espectro Autista (TEA)'),
  ('10000000-0000-4000-a000-000000000002', 'TDAH'),
  ('10000000-0000-4000-a000-000000000002', 'Dislexia'),
  ('10000000-0000-4000-a000-000000000003', 'Deficiência intelectual'),
  ('10000000-0000-4000-a000-000000000004', 'Transtorno do Espectro Autista (TEA)'),
  ('10000000-0000-4000-a000-000000000004', 'TDAH'),
  ('10000000-0000-4000-a000-000000000005', 'Baixa visão'),
  ('10000000-0000-4000-a000-000000000006', 'Dislexia'),
  ('10000000-0000-4000-a000-000000000008', 'TDAH')
) as v(aluno_id, deficiencia);

-- ----------------------------------------------------------------------------
-- 11. adaptacoes, paee, pei, estudos_caso
-- ----------------------------------------------------------------------------
insert into public.adaptacoes (aluno_id, descricao, data_aplicacao, ano_letivo, trimestre, disciplina_id, criado_por)
select v.aluno_id::uuid, v.descricao, v.data_aplicacao::timestamptz, 2026, v.trimestre::smallint,
       (select d.id from public.disciplinas d where d.nome = v.disciplina),
       '00000000-0000-4000-a000-000000000001'
from (values
  ('10000000-0000-4000-a000-000000000001', 'Exemplo fictício: leitura com apoio de imagens.', '2026-03-15 10:00:00-03', 1, 'Língua Portuguesa'),
  ('10000000-0000-4000-a000-000000000002', 'Exemplo fictício: prova com enunciados mais curtos.', '2026-03-16 10:00:00-03', 1, 'Matemática'),
  ('10000000-0000-4000-a000-000000000002', 'Exemplo fictício: tempo adicional na atividade.', '2026-06-15 10:00:00-03', 2, 'Matemática'),
  ('10000000-0000-4000-a000-000000000003', 'Exemplo fictício: atividade com material concreto.', '2026-03-17 10:00:00-03', 1, null),
  ('10000000-0000-4000-a000-000000000004', 'Exemplo fictício: roteiro de estudo em etapas.', '2026-05-12 10:00:00-03', null, 'Ciências'),
  ('10000000-0000-4000-a000-000000000005', 'Exemplo fictício: texto com fonte ampliada.', '2026-06-16 10:00:00-03', 2, null)
) as v(aluno_id, descricao, data_aplicacao, trimestre, disciplina);

insert into public.paee (aluno_id, ano_letivo, criado_por) values
  ('10000000-0000-4000-a000-000000000001', 2026, '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000002', 2026, '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000004', 2025, '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000004', 2026, '00000000-0000-4000-a000-000000000001');

insert into public.pei (aluno_id, ano_letivo, criado_por) values
  ('10000000-0000-4000-a000-000000000002', 2026, '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000004', 2026, '00000000-0000-4000-a000-000000000001');

insert into public.estudos_caso (aluno_id, ano_letivo, titulo, texto, data_registro, criado_por) values
  ('10000000-0000-4000-a000-000000000002', 2026, 'Exemplo fictício 1', 'Exemplo fictício: registro de acompanhamento para testes.', '2026-04-10 10:00:00-03', '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000004', 2026, 'Exemplo fictício 2', 'Exemplo fictício: registro de acompanhamento para testes.', '2026-05-10 10:00:00-03', '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000004', 2026, 'Exemplo fictício 3', 'Exemplo fictício: registro de acompanhamento para testes.', '2026-06-10 10:00:00-03', '00000000-0000-4000-a000-000000000001');

-- ----------------------------------------------------------------------------
-- 12. competencias
-- ----------------------------------------------------------------------------
insert into public.competencias (ano_serie_id, disciplina_id, codigo, descricao, ordem, criado_por)
select (select a.id from public.anos_series a where a.nome = v.serie),
       (select d.id from public.disciplinas d where d.nome = v.disciplina),
       'EX-' || v.n,
       'Competência de exemplo ' || v.n || ' de ' || v.disciplina || ' (' || v.serie || ')',
       v.n::smallint,
       '00000000-0000-4000-a000-000000000001'
from (values
  ('3º Ano', 'Língua Portuguesa', 1),
  ('3º Ano', 'Língua Portuguesa', 2),
  ('3º Ano', 'Matemática', 1),
  ('3º Ano', 'Matemática', 2),
  ('6º Ano', 'Matemática', 1),
  ('6º Ano', 'Matemática', 2)
) as v(serie, disciplina, n);

-- ----------------------------------------------------------------------------
-- 13. avaliacao_competencias e relatorios
-- ----------------------------------------------------------------------------
insert into public.avaliacao_competencias (aluno_id, competencia_id, ano_letivo, trimestre, nivel_id, observacao, criado_por)
select v.aluno_id::uuid, c.id, 2026, t.trimestre,
       (select n.id from public.niveis_competencia n where n.nome = case t.trimestre when 1 then v.nivel_t1 else v.nivel_t2 end),
       null,
       '00000000-0000-4000-a000-000000000001'
from (values
  ('10000000-0000-4000-a000-000000000002', 'Língua Portuguesa', 'Nível de exemplo 1', 'Nível de exemplo 2'),
  ('10000000-0000-4000-a000-000000000002', 'Matemática', 'Nível de exemplo 2', 'Nível de exemplo 3'),
  ('10000000-0000-4000-a000-000000000003', 'Matemática', 'Nível de exemplo 1', 'Nível de exemplo 1')
) as v(aluno_id, disciplina, nivel_t1, nivel_t2)
join public.competencias c
  on c.ano_serie_id = (select a.id from public.anos_series a where a.nome = '3º Ano')
 and c.disciplina_id = (select d.id from public.disciplinas d where d.nome = v.disciplina)
cross join (values (1::smallint), (2::smallint)) as t(trimestre);

insert into public.relatorios (aluno_id, tipo, ano_letivo, trimestre, dados_retrato, observacoes, criado_por) values
  ('10000000-0000-4000-a000-000000000002', 'trimestral', 2026, 1, '{}'::jsonb, 'Exemplo fictício: relatório para testes.', '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000004', 'anual', 2025, null, '{}'::jsonb, 'Exemplo fictício: relatório para testes.', '00000000-0000-4000-a000-000000000001');
