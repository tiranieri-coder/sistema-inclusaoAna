begin;

create extension if not exists pgtap with schema extensions;

select * from no_plan();

-- =============================================================================
-- Preparação de dados fictícios (como postgres; tudo será revertido no ROLLBACK)
-- Perfis:
--   u_ativo          -> autenticado, em usuarios_autorizados com ativo = true
--   u_inativo        -> autenticado, em usuarios_autorizados com ativo = false
--   u_nao_autorizado -> autenticado, fora de usuarios_autorizados
--   anon             -> não autenticado
-- =============================================================================
create temp table _ctx (
  k text primary key,
  v uuid not null
) on commit drop;

do $$
declare
  v_u_ativo uuid := gen_random_uuid();
  v_u_inativo uuid := gen_random_uuid();
  v_u_nao_aut uuid := gen_random_uuid();
  v_serie_id uuid;
  v_disc_id uuid;
  v_def_id uuid;
  v_nivel_id uuid;
  v_aluno_id uuid;
  v_comp_id uuid;
begin
  insert into auth.users (id, aud, role, email) values
    (v_u_ativo, 'authenticated', 'authenticated', 'ativo.rls@exemplo.local'),
    (v_u_inativo, 'authenticated', 'authenticated', 'inativo.rls@exemplo.local'),
    (v_u_nao_aut, 'authenticated', 'authenticated', 'naoaut.rls@exemplo.local');

  insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email, ativo) values
    (v_u_ativo, 'Professora Ficticia Ativa', 'ativo.rls@exemplo.local', true),
    (v_u_inativo, 'Tecnico Ficticio Inativo', 'inativo.rls@exemplo.local', false);

  select id into v_serie_id from public.anos_series where ordem = 13;

  insert into public.disciplinas (nome, codigo, ordem)
  values ('Disciplina Ficticia RLS', 'DFRLS', 1)
  returning id into v_disc_id;

  insert into public.deficiencias (nome, descricao)
  values ('Necessidade Ficticia RLS', 'Descricao ficticia')
  returning id into v_def_id;

  insert into public.niveis_competencia (nome, ordem, descricao)
  values ('Nivel Ficticio RLS', 1, 'Nivel de teste')
  returning id into v_nivel_id;

  insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo, criado_por)
  values ('Estudante Ficticio RLS', v_serie_id, 'A', 2026, v_u_ativo)
  returning id into v_aluno_id;

  insert into public.aluno_deficiencias (aluno_id, deficiencia_id, criado_por)
  values (v_aluno_id, v_def_id, v_u_ativo);

  insert into public.paee (aluno_id, ano_letivo, criado_por)
  values (v_aluno_id, 2026, v_u_ativo);

  insert into public.pei (aluno_id, ano_letivo, criado_por)
  values (v_aluno_id, 2026, v_u_ativo);

  insert into public.estudos_caso (aluno_id, ano_letivo, titulo, texto, criado_por)
  values (v_aluno_id, 2026, 'Estudo Ficticio', 'Conteudo ficticio', v_u_ativo);

  insert into public.adaptacoes (aluno_id, descricao, ano_letivo, trimestre, disciplina_id, criado_por)
  values (v_aluno_id, 'Adaptacao ficticia', 2026, 1, v_disc_id, v_u_ativo);

  insert into public.avaliacoes (
    aluno_id, disciplina_id, ano_letivo, trimestre, titulo,
    caminho_arquivo, nome_arquivo_original, tipo_mime, tamanho_bytes, criado_por
  ) values (
    v_aluno_id, v_disc_id, 2026, 1, 'Avaliacao Ficticia',
    v_aluno_id || '/2026/t1/seed.pdf', 'seed.pdf', 'application/pdf', 1024, v_u_ativo
  );

  insert into public.competencias (ano_serie_id, disciplina_id, codigo, descricao, ordem, criado_por)
  values (v_serie_id, v_disc_id, 'COMP-RLS-1', 'Competencia ficticia', 1, v_u_ativo)
  returning id into v_comp_id;

  insert into public.avaliacao_competencias (aluno_id, competencia_id, ano_letivo, trimestre, nivel_id, criado_por)
  values (v_aluno_id, v_comp_id, 2026, 1, v_nivel_id, v_u_ativo);

  insert into public.relatorios (aluno_id, tipo, ano_letivo, trimestre, dados_retrato, criado_por)
  values (v_aluno_id, 'trimestral', 2026, 1, '{"origem":"teste"}'::jsonb, v_u_ativo);

  insert into _ctx (k, v) values
    ('u_ativo', v_u_ativo),
    ('u_inativo', v_u_inativo),
    ('u_nao_aut', v_u_nao_aut),
    ('serie_id', v_serie_id),
    ('disc_id', v_disc_id),
    ('def_id', v_def_id),
    ('nivel_id', v_nivel_id),
    ('aluno_id', v_aluno_id),
    ('comp_id', v_comp_id);
end $$;

-- =============================================================================
-- 1. PERFIL ANON: não lê, não grava e não trunca nenhuma das 17 tabelas
-- =============================================================================
do $$
declare
  v_t text;
  v_tabelas text[] := array[
    'usuarios_autorizados', 'audit_log',
    'anos_series', 'disciplinas', 'deficiencias', 'niveis_competencia',
    'alunos', 'aluno_matriculas', 'aluno_deficiencias',
    'paee', 'pei', 'estudos_caso', 'adaptacoes', 'avaliacoes',
    'competencias', 'avaliacao_competencias', 'relatorios'
  ];
  v_err text;
begin
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;

  foreach v_t in array v_tabelas loop
    v_err := null;
    begin
      execute format('select count(*) from public.%I', v_t);
    exception when insufficient_privilege then
      v_err := sqlstate;
    end;
    if v_err <> '42501' then
      raise exception 'anon conseguiu SELECT em % (esperado 42501, obtido %)', v_t, coalesce(v_err, 'SEM_ERRO');
    end if;

    v_err := null;
    begin
      execute format('delete from public.%I', v_t);
    exception when insufficient_privilege then
      v_err := sqlstate;
    end;
    if v_err <> '42501' then
      raise exception 'anon conseguiu DELETE em % (esperado 42501, obtido %)', v_t, coalesce(v_err, 'SEM_ERRO');
    end if;

    v_err := null;
    begin
      execute format('truncate table public.%I', v_t);
    exception when insufficient_privilege then
      v_err := sqlstate;
    end;
    if v_err <> '42501' then
      raise exception 'anon conseguiu TRUNCATE em % (esperado 42501, obtido %)', v_t, coalesce(v_err, 'SEM_ERRO');
    end if;
  end loop;

  reset role;
end $$;

select pass('anon bloqueado (42501) em SELECT, DELETE e TRUNCATE nas 17 tabelas de public');

-- =============================================================================
-- 2. PERFIL AUTENTICADO NÃO AUTORIZADO e AUTORIZADO INATIVO:
--    SELECT = 0 linhas em todas as 17 tabelas; INSERT/UPDATE/DELETE/TRUNCATE bloqueados em todas as 17
-- =============================================================================
do $$
declare
  v_perfil text;
  v_uid uuid;
  v_t text;
  v_cnt int;
  v_rows int;
  v_err text;
  v_serie_id uuid := (select v from _ctx where k = 'serie_id');
  v_disc_id uuid := (select v from _ctx where k = 'disc_id');
  v_def_id uuid := (select v from _ctx where k = 'def_id');
  v_nivel_id uuid := (select v from _ctx where k = 'nivel_id');
  v_aluno_id uuid := (select v from _ctx where k = 'aluno_id');
  v_comp_id uuid := (select v from _ctx where k = 'comp_id');
  v_tabelas text[] := array[
    'usuarios_autorizados', 'audit_log',
    'anos_series', 'disciplinas', 'deficiencias', 'niveis_competencia',
    'alunos', 'aluno_matriculas', 'aluno_deficiencias',
    'paee', 'pei', 'estudos_caso', 'adaptacoes', 'avaliacoes',
    'competencias', 'avaliacao_competencias', 'relatorios'
  ];
  v_inserts jsonb;
begin
  v_inserts := jsonb_build_object(
    'usuarios_autorizados', format('insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email) values (%L, ''X'', ''x@e.local'')', gen_random_uuid()),
    'audit_log', 'insert into public.audit_log (tabela, operacao, dados_novos) values (''alunos'', ''INSERT'', ''{}''::jsonb)',
    'anos_series', 'insert into public.anos_series (etapa, nome, ordem) values (''educacao_infantil'', ''Bloco X'', 1)',
    'disciplinas', 'insert into public.disciplinas (nome) values (''Disc Bloq'')',
    'deficiencias', 'insert into public.deficiencias (nome) values (''Def Bloq'')',
    'niveis_competencia', 'insert into public.niveis_competencia (nome, ordem) values (''Niv Bloq'', 9)',
    'alunos', format('insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo) values (''Aluno Bloq'', %L, ''Z'', 2026)', v_serie_id),
    'aluno_matriculas', format('insert into public.aluno_matriculas (aluno_id, ano_letivo, ano_serie_id, turma) values (%L, 2025, %L, ''Z'')', v_aluno_id, v_serie_id),
    'aluno_deficiencias', format('insert into public.aluno_deficiencias (aluno_id, deficiencia_id) values (%L, %L)', v_aluno_id, v_def_id),
    'paee', format('insert into public.paee (aluno_id, ano_letivo) values (%L, 2025)', v_aluno_id),
    'pei', format('insert into public.pei (aluno_id, ano_letivo) values (%L, 2025)', v_aluno_id),
    'estudos_caso', format('insert into public.estudos_caso (aluno_id, texto) values (%L, ''Bloq'')', v_aluno_id),
    'adaptacoes', format('insert into public.adaptacoes (aluno_id, descricao, ano_letivo) values (%L, ''Bloq'', 2026)', v_aluno_id),
    'avaliacoes', format('insert into public.avaliacoes (aluno_id, disciplina_id, ano_letivo, trimestre, titulo, caminho_arquivo, nome_arquivo_original, tipo_mime) values (%L, %L, 2026, 2, ''Bloq'', %L, ''b.pdf'', ''application/pdf'')', v_aluno_id, v_disc_id, v_aluno_id || '/2026/t2/bloq.pdf'),
    'competencias', format('insert into public.competencias (ano_serie_id, disciplina_id, descricao) values (%L, %L, ''Bloq'')', v_serie_id, v_disc_id),
    'avaliacao_competencias', format('insert into public.avaliacao_competencias (aluno_id, competencia_id, ano_letivo, trimestre, nivel_id) values (%L, %L, 2026, 2, %L)', v_aluno_id, v_comp_id, v_nivel_id),
    'relatorios', format('insert into public.relatorios (aluno_id, tipo, ano_letivo) values (%L, ''anual'', 2026)', v_aluno_id)
  );

  foreach v_perfil in array array['u_nao_aut', 'u_inativo'] loop
    select v into v_uid from _ctx where k = v_perfil;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
    set local role authenticated;

    foreach v_t in array v_tabelas loop
      -- SELECT deve retornar 0 linhas
      execute format('select count(*) from public.%I', v_t) into v_cnt;
      if v_cnt <> 0 then
        raise exception '% leu % linhas em public.% (esperado 0)', v_perfil, v_cnt, v_t;
      end if;

      -- INSERT deve falhar com 42501
      v_err := null;
      begin
        execute v_inserts ->> v_t;
      exception when insufficient_privilege then
        v_err := sqlstate;
      end;
      if v_err <> '42501' then
        raise exception '% conseguiu INSERT em public.% (esperado 42501, obtido %)', v_perfil, v_t, coalesce(v_err, 'SEM_ERRO');
      end if;

      -- UPDATE deve afetar 0 linhas ou falhar com 42501
      v_err := null;
      v_rows := 0;
      begin
        execute format('update public.%I set id = id', v_t);
        get diagnostics v_rows = row_count;
      exception when insufficient_privilege then
        v_err := sqlstate;
      end;
      if v_rows <> 0 then
        raise exception '% atualizou % linhas em public.% (esperado 0)', v_perfil, v_rows, v_t;
      end if;

      -- DELETE deve afetar 0 linhas ou falhar com 42501
      v_err := null;
      v_rows := 0;
      begin
        execute format('delete from public.%I', v_t);
        get diagnostics v_rows = row_count;
      exception when insufficient_privilege then
        v_err := sqlstate;
      end;
      if v_rows <> 0 then
        raise exception '% excluiu % linhas em public.% (esperado 0)', v_perfil, v_rows, v_t;
      end if;

      -- TRUNCATE deve sempre falhar com 42501
      v_err := null;
      begin
        execute format('truncate table public.%I', v_t);
      exception when insufficient_privilege then
        v_err := sqlstate;
      end;
      if v_err <> '42501' then
        raise exception '% conseguiu TRUNCATE em public.% (esperado 42501, obtido %)', v_perfil, v_t, coalesce(v_err, 'SEM_ERRO');
      end if;
    end loop;

    reset role;
  end loop;
end $$;

select pass('Autenticado nao autorizado bloqueado em leitura, gravacao e truncate nas 17 tabelas');
select pass('Autorizado inativo bloqueado em leitura, gravacao e truncate nas 17 tabelas');

-- =============================================================================
-- 3. PERFIL AUTORIZADO ATIVO:
--    - Lê todas as 17 tabelas
--    - Não pode gravar/alterar/excluir em usuarios_autorizados e audit_log (Decisões 2 e 3)
--    - Executa CRUD completo (INSERT/SELECT/UPDATE/DELETE) em todas as 15 tabelas permitidas
-- =============================================================================
do $$
declare
  v_uid uuid := (select v from _ctx where k = 'u_ativo');
  v_t text;
  v_cnt int;
  v_err text;
  v_tabelas_todas text[] := array[
    'usuarios_autorizados', 'audit_log',
    'anos_series', 'disciplinas', 'deficiencias', 'niveis_competencia',
    'alunos', 'aluno_matriculas', 'aluno_deficiencias',
    'paee', 'pei', 'estudos_caso', 'adaptacoes', 'avaliacoes',
    'competencias', 'avaliacao_competencias', 'relatorios'
  ];
  v_nova_serie uuid;
  v_nova_disc uuid;
  v_nova_def uuid;
  v_novo_nivel uuid;
  v_novo_aluno uuid;
  v_nova_mat uuid;
  v_novo_vinc uuid;
  v_novo_paee uuid;
  v_novo_pei uuid;
  v_novo_estudo uuid;
  v_nova_adap uuid;
  v_nova_aval uuid;
  v_nova_comp uuid;
  v_nova_avcomp uuid;
  v_novo_rel uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- SELECT em todas as 17 tabelas deve retornar >= 1 linha
  foreach v_t in array v_tabelas_todas loop
    execute format('select count(*) from public.%I', v_t) into v_cnt;
    if v_cnt < 1 then
      raise exception 'u_ativo leu 0 linhas em public.% (esperado >= 1)', v_t;
    end if;
  end loop;

  -- Decisões 2 e 3: usuarios_autorizados e audit_log são somente leitura pela API
  foreach v_t in array array['usuarios_autorizados', 'audit_log'] loop
    v_err := null;
    begin
      execute format('update public.%I set id = id', v_t);
    exception when insufficient_privilege then v_err := sqlstate; end;
    if v_err <> '42501' then raise exception 'u_ativo conseguiu UPDATE em %', v_t; end if;

    v_err := null;
    begin
      execute format('delete from public.%I', v_t);
    exception when insufficient_privilege then v_err := sqlstate; end;
    if v_err <> '42501' then raise exception 'u_ativo conseguiu DELETE em %', v_t; end if;

    v_err := null;
    begin
      execute format('truncate table public.%I', v_t);
    exception when insufficient_privilege then v_err := sqlstate; end;
    if v_err <> '42501' then raise exception 'u_ativo conseguiu TRUNCATE em %', v_t; end if;
  end loop;

  v_err := null;
  begin
    insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email)
    values (gen_random_uuid(), 'Intruso', 'intruso@exemplo.local');
  exception when insufficient_privilege then v_err := sqlstate; end;
  if v_err <> '42501' then raise exception 'u_ativo conseguiu INSERT em usuarios_autorizados'; end if;

  v_err := null;
  begin
    insert into public.audit_log (tabela, operacao, dados_novos)
    values ('alunos', 'INSERT', '{}'::jsonb);
  exception when insufficient_privilege then v_err := sqlstate; end;
  if v_err <> '42501' then raise exception 'u_ativo conseguiu INSERT em audit_log'; end if;

  -- CRUD completo nas 15 tabelas de catálogo e negócio
  insert into public.anos_series (etapa, nome, ordem)
  values ('educacao_infantil', 'Grupo Teste CRUD', 1)
  returning id into v_nova_serie;
  update public.anos_series set nome = 'Grupo Teste CRUD Editado' where id = v_nova_serie;

  insert into public.disciplinas (nome, codigo)
  values ('Disciplina CRUD', 'DCRUD')
  returning id into v_nova_disc;
  update public.disciplinas set nome = 'Disciplina CRUD Editada' where id = v_nova_disc;

  insert into public.deficiencias (nome)
  values ('Deficiencia CRUD')
  returning id into v_nova_def;
  update public.deficiencias set descricao = 'Editada' where id = v_nova_def;

  insert into public.niveis_competencia (nome, ordem)
  values ('Nivel CRUD', 2)
  returning id into v_novo_nivel;
  update public.niveis_competencia set descricao = 'Editado' where id = v_novo_nivel;

  insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo)
  values ('Estudante CRUD', v_nova_serie, 'A', 2026)
  returning id into v_novo_aluno;
  update public.alunos set turma = 'B' where id = v_novo_aluno;

  insert into public.aluno_matriculas (aluno_id, ano_letivo, ano_serie_id, turma)
  values (v_novo_aluno, 2025, v_nova_serie, 'A')
  returning id into v_nova_mat;
  update public.aluno_matriculas set turma = 'C' where id = v_nova_mat;

  insert into public.aluno_deficiencias (aluno_id, deficiencia_id)
  values (v_novo_aluno, v_nova_def)
  returning id into v_novo_vinc;
  update public.aluno_deficiencias set observacoes = 'Obs CRUD' where id = v_novo_vinc;

  insert into public.paee (aluno_id, ano_letivo)
  values (v_novo_aluno, 2026)
  returning id into v_novo_paee;
  update public.paee set ano_letivo = 2025 where id = v_novo_paee;

  insert into public.pei (aluno_id, ano_letivo)
  values (v_novo_aluno, 2026)
  returning id into v_novo_pei;
  update public.pei set ano_letivo = 2025 where id = v_novo_pei;

  insert into public.estudos_caso (aluno_id, texto)
  values (v_novo_aluno, 'Texto CRUD')
  returning id into v_novo_estudo;
  update public.estudos_caso set texto = 'Texto CRUD Editado' where id = v_novo_estudo;

  insert into public.adaptacoes (aluno_id, descricao, ano_letivo, trimestre, disciplina_id)
  values (v_novo_aluno, 'Adaptacao CRUD', 2026, 1, v_nova_disc)
  returning id into v_nova_adap;
  update public.adaptacoes set descricao = 'Adaptacao CRUD Editada' where id = v_nova_adap;

  insert into public.avaliacoes (
    aluno_id, disciplina_id, ano_letivo, trimestre, titulo,
    caminho_arquivo, nome_arquivo_original, tipo_mime
  ) values (
    v_novo_aluno, v_nova_disc, 2026, 1, 'Avaliacao CRUD',
    v_novo_aluno || '/2026/t1/crud.pdf', 'crud.pdf', 'application/pdf'
  ) returning id into v_nova_aval;
  update public.avaliacoes set titulo = 'Avaliacao CRUD Editada' where id = v_nova_aval;

  insert into public.competencias (ano_serie_id, disciplina_id, descricao)
  values (v_nova_serie, v_nova_disc, 'Competencia CRUD')
  returning id into v_nova_comp;
  update public.competencias set descricao = 'Competencia CRUD Editada' where id = v_nova_comp;

  insert into public.avaliacao_competencias (aluno_id, competencia_id, ano_letivo, trimestre, nivel_id)
  values (v_novo_aluno, v_nova_comp, 2026, 1, v_novo_nivel)
  returning id into v_nova_avcomp;
  update public.avaliacao_competencias set observacao = 'Evolucao CRUD' where id = v_nova_avcomp;

  insert into public.relatorios (aluno_id, tipo, ano_letivo, trimestre, dados_retrato)
  values (v_novo_aluno, 'trimestral', 2026, 1, '{"ok":true}'::jsonb)
  returning id into v_novo_rel;
  update public.relatorios set observacoes = 'Obs Rel CRUD' where id = v_novo_rel;

  -- DELETE explícito em todas as 15 tabelas (na ordem reversa das FKs)
  delete from public.relatorios where id = v_novo_rel;
  delete from public.avaliacao_competencias where id = v_nova_avcomp;
  delete from public.competencias where id = v_nova_comp;
  delete from public.avaliacoes where id = v_nova_aval;
  delete from public.adaptacoes where id = v_nova_adap;
  delete from public.estudos_caso where id = v_novo_estudo;
  delete from public.pei where id = v_novo_pei;
  delete from public.paee where id = v_novo_paee;
  delete from public.aluno_deficiencias where id = v_novo_vinc;
  delete from public.aluno_matriculas where id = v_nova_mat;
  delete from public.alunos where id = v_novo_aluno;
  delete from public.niveis_competencia where id = v_novo_nivel;
  delete from public.deficiencias where id = v_nova_def;
  delete from public.disciplinas where id = v_nova_disc;
  delete from public.anos_series where id = v_nova_serie;

  reset role;
end $$;

select pass('Autorizado ativo le todas as 17 tabelas, tem escrita bloqueada em usuarios_autorizados/audit_log e CRUD completo nas 15 tabelas permitidas');

-- =============================================================================
-- 4. Revogação imediata: desativar ativo = false corta acesso na hora
-- =============================================================================
do $$
declare
  v_uid uuid := (select v from _ctx where k = 'u_ativo');
  v_cnt int;
begin
  update public.usuarios_autorizados set ativo = false where usuario_id = v_uid;

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into v_cnt from public.alunos;
  if v_cnt <> 0 then
    raise exception 'Desativar usuarios_autorizados.ativo nao cortou leitura em alunos (leu %)', v_cnt;
  end if;

  reset role;
end $$;

select pass('Desativar usuarios_autorizados.ativo = false corta o acesso imediatamente');

select * from finish();

rollback;
