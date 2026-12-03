begin;

create extension if not exists pgtap with schema extensions;

select * from no_plan();

create temp table _ctx_aud (
  k text primary key,
  v uuid not null
) on commit drop;

do $$
declare
  v_u1 uuid := gen_random_uuid();
  v_u2 uuid := gen_random_uuid();
  v_serie uuid;
begin
  insert into auth.users (id, aud, role, email) values
    (v_u1, 'authenticated', 'authenticated', 'aut1.aud@exemplo.local'),
    (v_u2, 'authenticated', 'authenticated', 'aut2.aud@exemplo.local');

  insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email, ativo) values
    (v_u1, 'Autora Um', 'aut1.aud@exemplo.local', true),
    (v_u2, 'Autor Dois', 'aut2.aud@exemplo.local', true);

  select id into v_serie from public.anos_series where ordem = 12;

  insert into _ctx_aud (k, v) values
    ('u1', v_u1),
    ('u2', v_u2),
    ('serie', v_serie);
end $$;

-- =============================================================================
-- 1. Autoria confiável (Req 3): cliente NÃO consegue falsificar criado_por/atualizado_por/criado_em
-- =============================================================================
do $$
declare
  v_u1 uuid := (select v from _ctx_aud where k = 'u1');
  v_u2 uuid := (select v from _ctx_aud where k = 'u2');
  v_serie uuid := (select v from _ctx_aud where k = 'serie');
  v_aluno_id uuid;
  v_row public.alunos%rowtype;
  v_criado_em_orig timestamptz;
begin
  -- u1 tenta inserir falsificando criado_por = u2, atualizado_por = u2 e criado_em antigo
  perform set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.alunos (
    nome_completo, ano_serie_id, turma, ano_letivo,
    criado_por, atualizado_por, criado_em, atualizado_em
  ) values (
    'Estudante Anti-Falsificacao', v_serie, 'A', 2026,
    v_u2, v_u2, '2001-01-01T00:00:00Z'::timestamptz, '2001-01-01T00:00:00Z'::timestamptz
  ) returning id into v_aluno_id;

  select * into v_row from public.alunos where id = v_aluno_id;
  if v_row.criado_por <> v_u1 or v_row.atualizado_por <> v_u1 then
    raise exception 'Falsificacao em INSERT aceita: criado_por=%, atualizado_por=%', v_row.criado_por, v_row.atualizado_por;
  end if;
  if v_row.criado_em < now() - interval '1 minute' then
    raise exception 'Falsificacao de criado_em em INSERT aceita: %', v_row.criado_em;
  end if;
  v_criado_em_orig := v_row.criado_em;

  -- u2 tenta alterar falsificando criado_por = u2, atualizado_por = u1 e criado_em antigo
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  update public.alunos
     set turma = 'B',
         criado_por = v_u2,
         atualizado_por = v_u1,
         criado_em = '2002-02-02T00:00:00Z'::timestamptz
   where id = v_aluno_id;

  select * into v_row from public.alunos where id = v_aluno_id;
  if v_row.criado_por <> v_u1 then
    raise exception 'criado_por foi alterado em UPDATE: %', v_row.criado_por;
  end if;
  if v_row.criado_em <> v_criado_em_orig then
    raise exception 'criado_em foi alterado em UPDATE';
  end if;
  if v_row.atualizado_por <> v_u2 then
    raise exception 'atualizado_por falsificado em UPDATE: esperado %, obtido %', v_u2, v_row.atualizado_por;
  end if;

  reset role;

  -- Como postgres (sem auth.uid()), criado_por enviado é respeitado (seed / painel)
  perform set_config('request.jwt.claims', '{}', true);
  insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo, criado_por)
  values ('Estudante Seed Postgres', v_serie, 'A', 2026, v_u2)
  returning * into v_row;

  if v_row.criado_por <> v_u2 then
    raise exception 'criado_por explicito como postgres nao foi respeitado';
  end if;
end $$;

select pass('Autoria confiavel impede falsificacao por clientes e respeita insercoes de seed/painel');

-- =============================================================================
-- 2. Auditoria automática (Req 4): INSERT, UPDATE efetivo, no-op UPDATE ignorado e DELETE
--    Verificado em todas as 16 tabelas auditadas (15 como u1 + usuarios_autorizados como postgres)
-- =============================================================================
do $$
declare
  v_u1 uuid := (select v from _ctx_aud where k = 'u1');
  v_serie_id uuid;
  v_disc_id uuid;
  v_def_id uuid;
  v_nivel_id uuid;
  v_aluno_id uuid;
  v_mat_id uuid;
  v_vinc_id uuid;
  v_paee_id uuid;
  v_pei_id uuid;
  v_estudo_id uuid;
  v_adap_id uuid;
  v_aval_id uuid;
  v_comp_id uuid;
  v_avcomp_id uuid;
  v_rel_id uuid;
  v_ua_id uuid;
  v_cnt_antes int;
  v_cnt_depois int;
  v_t text;
  v_op text;
  v_audit_cnt int;
  v_tabelas_15 text[] := array[
    'anos_series', 'disciplinas', 'deficiencias', 'niveis_competencia',
    'alunos', 'aluno_matriculas', 'aluno_deficiencias',
    'paee', 'pei', 'estudos_caso', 'adaptacoes', 'avaliacoes',
    'competencias', 'avaliacao_competencias', 'relatorios'
  ];
begin
  -- Limpa logs de preparo (como postgres) para medição exata
  delete from public.audit_log;

  -- Testa auditoria na 16ª tabela: usuarios_autorizados (administrada pela TI / postgres)
  declare
    v_u3 uuid := gen_random_uuid();
  begin
    insert into auth.users (id, aud, role, email) values (v_u3, 'authenticated', 'authenticated', 'aut3.aud@exemplo.local');
    insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email, ativo)
    values (v_u3, 'TI Audit', 'aut3.aud@exemplo.local', true)
    returning id into v_ua_id;

    update public.usuarios_autorizados set nome_exibicao = 'TI Audit Editado' where id = v_ua_id;
    delete from public.usuarios_autorizados where id = v_ua_id;
  end;

  -- Executa INSERT, no-op UPDATE, UPDATE efetivo e DELETE nas 15 tabelas como u1
  perform set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.anos_series (etapa, nome, ordem) values ('educacao_infantil', 'Inf Audit', 2) returning id into v_serie_id;
  -- Verifica que no-op UPDATE não gera linha extra em audit_log
  select count(*) into v_cnt_antes from public.audit_log where tabela = 'anos_series' and registro_id = v_serie_id;
  update public.anos_series set nome = 'Inf Audit' where id = v_serie_id;
  select count(*) into v_cnt_depois from public.audit_log where tabela = 'anos_series' and registro_id = v_serie_id;
  if v_cnt_depois <> v_cnt_antes then
    raise exception 'No-op UPDATE gerou linha indevida em audit_log (antes=%, depois=%)', v_cnt_antes, v_cnt_depois;
  end if;
  update public.anos_series set nome = 'Inf Audit 2' where id = v_serie_id;

  insert into public.disciplinas (nome) values ('Disc Audit') returning id into v_disc_id;
  update public.disciplinas set nome = 'Disc Audit 2' where id = v_disc_id;

  insert into public.deficiencias (nome) values ('Def Audit') returning id into v_def_id;
  update public.deficiencias set nome = 'Def Audit 2' where id = v_def_id;

  insert into public.niveis_competencia (nome, ordem) values ('Niv Audit', 1) returning id into v_nivel_id;
  update public.niveis_competencia set nome = 'Niv Audit 2' where id = v_nivel_id;

  insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo)
  values ('Aluno Audit', v_serie_id, 'A', 2026) returning id into v_aluno_id;
  update public.alunos set turma = 'B' where id = v_aluno_id;

  insert into public.aluno_matriculas (aluno_id, ano_letivo, ano_serie_id, turma)
  values (v_aluno_id, 2025, v_serie_id, 'A') returning id into v_mat_id;
  update public.aluno_matriculas set turma = 'B' where id = v_mat_id;

  insert into public.aluno_deficiencias (aluno_id, deficiencia_id)
  values (v_aluno_id, v_def_id) returning id into v_vinc_id;
  update public.aluno_deficiencias set observacoes = 'Audit' where id = v_vinc_id;

  insert into public.paee (aluno_id, ano_letivo) values (v_aluno_id, 2026) returning id into v_paee_id;
  update public.paee set ano_letivo = 2025 where id = v_paee_id;

  insert into public.pei (aluno_id, ano_letivo) values (v_aluno_id, 2026) returning id into v_pei_id;
  update public.pei set ano_letivo = 2025 where id = v_pei_id;

  insert into public.estudos_caso (aluno_id, texto) values (v_aluno_id, 'Texto Audit') returning id into v_estudo_id;
  update public.estudos_caso set texto = 'Texto Audit 2' where id = v_estudo_id;

  insert into public.adaptacoes (aluno_id, descricao, ano_letivo) values (v_aluno_id, 'Adap Audit', 2026) returning id into v_adap_id;
  update public.adaptacoes set descricao = 'Adap Audit 2' where id = v_adap_id;

  insert into public.avaliacoes (
    aluno_id, disciplina_id, ano_letivo, trimestre, titulo,
    caminho_arquivo, nome_arquivo_original, tipo_mime
  ) values (
    v_aluno_id, v_disc_id, 2026, 1, 'Aval Audit',
    v_aluno_id || '/2026/t1/audit.pdf', 'audit.pdf', 'application/pdf'
  ) returning id into v_aval_id;
  update public.avaliacoes set titulo = 'Aval Audit 2' where id = v_aval_id;

  insert into public.competencias (ano_serie_id, disciplina_id, descricao)
  values (v_serie_id, v_disc_id, 'Comp Audit') returning id into v_comp_id;
  update public.competencias set descricao = 'Comp Audit 2' where id = v_comp_id;

  insert into public.avaliacao_competencias (aluno_id, competencia_id, ano_letivo, trimestre, nivel_id)
  values (v_aluno_id, v_comp_id, 2026, 1, v_nivel_id) returning id into v_avcomp_id;
  update public.avaliacao_competencias set observacao = 'Obs Audit' where id = v_avcomp_id;

  insert into public.relatorios (aluno_id, tipo, ano_letivo) values (v_aluno_id, 'anual', 2026) returning id into v_rel_id;
  update public.relatorios set observacoes = 'Rel Audit' where id = v_rel_id;

  -- DELETE em todas as 15 tabelas
  delete from public.relatorios where id = v_rel_id;
  delete from public.avaliacao_competencias where id = v_avcomp_id;
  delete from public.competencias where id = v_comp_id;
  delete from public.avaliacoes where id = v_aval_id;
  delete from public.adaptacoes where id = v_adap_id;
  delete from public.estudos_caso where id = v_estudo_id;
  delete from public.pei where id = v_pei_id;
  delete from public.paee where id = v_paee_id;
  delete from public.aluno_deficiencias where id = v_vinc_id;
  delete from public.aluno_matriculas where id = v_mat_id;
  delete from public.alunos where id = v_aluno_id;
  delete from public.niveis_competencia where id = v_nivel_id;
  delete from public.deficiencias where id = v_def_id;
  delete from public.disciplinas where id = v_disc_id;
  delete from public.anos_series where id = v_serie_id;

  -- Conferir que audit_log possui INSERT, UPDATE e DELETE com usuario_id = v_u1 para todas as 15 tabelas
  foreach v_t in array v_tabelas_15 loop
    foreach v_op in array array['INSERT', 'UPDATE', 'DELETE'] loop
      select count(*) into v_audit_cnt
      from public.audit_log
      where tabela = v_t
        and operacao = v_op
        and usuario_id = v_u1
        and registro_id is not null;

      if v_audit_cnt < 1 then
        raise exception 'Falta registro de auditoria para %.% com usuario_id=%', v_t, v_op, v_u1;
      end if;
    end loop;
  end loop;

  -- Conferir auditoria de usuarios_autorizados (INSERT, UPDATE, DELETE)
  foreach v_op in array array['INSERT', 'UPDATE', 'DELETE'] loop
    select count(*) into v_audit_cnt
    from public.audit_log
    where tabela = 'usuarios_autorizados'
      and operacao = v_op
      and registro_id = v_ua_id;

    if v_audit_cnt <> 1 then
      raise exception 'Falta auditoria para usuarios_autorizados.% (obtido=%)', v_op, v_audit_cnt;
    end if;
  end loop;

  reset role;
end $$;

select pass('Gatilhos de auditoria registram INSERT, UPDATE efetivo (ignorando no-op) e DELETE em todas as 16 tabelas com usuario_id correto');

select * from finish();

rollback;
