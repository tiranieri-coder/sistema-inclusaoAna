begin;

create extension if not exists pgtap with schema extensions;

select plan(25);

create temp table _ctx_b6 (
  k text primary key,
  v uuid not null
) on commit drop;

do $$
declare
  v_u_ativo uuid := gen_random_uuid();
  v_u_outro uuid := gen_random_uuid();
  v_u_inativo uuid := gen_random_uuid();
  v_u_nao_aut uuid := gen_random_uuid();
  v_serie_id uuid;
  v_disc_id uuid;
  v_aluno_id uuid;
  v_obj_aud_id uuid;
  v_obj_outro_id uuid;
begin
  insert into auth.users (id, aud, role, email) values
    (v_u_ativo, 'authenticated', 'authenticated', 'ativo.b6@exemplo.local'),
    (v_u_outro, 'authenticated', 'authenticated', 'outro.b6@exemplo.local'),
    (v_u_inativo, 'authenticated', 'authenticated', 'inativo.b6@exemplo.local'),
    (v_u_nao_aut, 'authenticated', 'authenticated', 'naoaut.b6@exemplo.local');

  insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email, ativo) values
    (v_u_ativo, 'Professora B6 Ativa', 'ativo.b6@exemplo.local', true),
    (v_u_outro, 'Tecnico B6 Ativo', 'outro.b6@exemplo.local', true),
    (v_u_inativo, 'Pessoa B6 Inativa', 'inativo.b6@exemplo.local', false);

  select id into v_serie_id from public.anos_series where ordem = 11;

  insert into public.disciplinas (nome, codigo, ordem)
  values ('Disciplina Teste B6', 'DTB6', 99)
  returning id into v_disc_id;

  insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo, criado_por)
  values ('Estudante Teste B6', v_serie_id, 'A', 2026, v_u_ativo)
  returning id into v_aluno_id;

  -- Outro bucket fictício para validar isolamento
  insert into storage.buckets (id, name, public)
  values ('outro-bucket-b6', 'outro-bucket-b6', false);

  -- Limpa objetos pré-existentes na transação (se houver) para contagens exatas
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where bucket_id in ('avaliacoes-adaptadas', 'outro-bucket-b6');
  perform set_config('storage.allow_delete_query', 'false', true);

  -- 1) Arquivo antigo (> 24h) SEM linha em avaliacoes -> deve aparecer (mais antigo: 48h)
  insert into storage.objects (bucket_id, name, owner, created_at, metadata)
  values (
    'avaliacoes-adaptadas',
    v_aluno_id || '/2026/t1/orfao-48h.pdf',
    v_u_ativo,
    now() - interval '48 hours',
    '{"size":2048,"mimetype":"application/pdf"}'::jsonb
  ) returning id into v_obj_aud_id;

  -- 1b) Segundo arquivo antigo (> 24h) SEM linha -> deve aparecer em 2º lugar (30h)
  insert into storage.objects (bucket_id, name, owner, created_at, metadata)
  values (
    'avaliacoes-adaptadas',
    v_aluno_id || '/2026/t1/orfao-30h.png',
    v_u_ativo,
    now() - interval '30 hours',
    '{"size":4096,"mimetype":"image/png"}'::jsonb
  );

  -- 2) Arquivo antigo (> 24h) COM linha em avaliacoes -> NÃO deve aparecer
  insert into storage.objects (bucket_id, name, owner, created_at, metadata)
  values (
    'avaliacoes-adaptadas',
    v_aluno_id || '/2026/t1/registrado-48h.pdf',
    v_u_ativo,
    now() - interval '48 hours',
    '{"size":1024,"mimetype":"application/pdf"}'::jsonb
  );

  insert into public.avaliacoes (
    aluno_id, disciplina_id, ano_letivo, trimestre, titulo,
    caminho_arquivo, nome_arquivo_original, tipo_mime, tamanho_bytes, criado_por
  ) values (
    v_aluno_id, v_disc_id, 2026, 1, 'Avaliacao Registrada B6',
    v_aluno_id || '/2026/t1/registrado-48h.pdf', 'registrado.pdf', 'application/pdf', 1024, v_u_ativo
  );

  -- 3) Arquivo novo (< 24h) SEM linha -> NÃO deve aparecer
  insert into storage.objects (bucket_id, name, owner, created_at, metadata)
  values (
    'avaliacoes-adaptadas',
    v_aluno_id || '/2026/t1/recente-2h.pdf',
    v_u_ativo,
    now() - interval '2 hours',
    '{"size":1024,"mimetype":"application/pdf"}'::jsonb
  );

  -- 4) Arquivo antigo (> 24h) SEM linha em OUTRO bucket -> NÃO deve aparecer
  insert into storage.objects (bucket_id, name, owner, created_at, metadata)
  values (
    'outro-bucket-b6',
    'outro/orfao-48h.pdf',
    v_u_ativo,
    now() - interval '48 hours',
    '{"size":512,"mimetype":"application/pdf"}'::jsonb
  ) returning id into v_obj_outro_id;

  -- 4b) Marcador de exclusão e placeholder de pasta antigos -> NÃO devem aparecer
  insert into storage.objects (bucket_id, name, owner, created_at, is_delete_marker, metadata)
  values (
    'avaliacoes-adaptadas',
    v_aluno_id || '/2026/t1/marcador-exclusao.pdf',
    v_u_ativo,
    now() - interval '48 hours',
    true,
    '{"size":100,"mimetype":"application/pdf"}'::jsonb
  );

  insert into storage.objects (bucket_id, name, owner, created_at, metadata)
  values (
    'avaliacoes-adaptadas',
    v_aluno_id || '/.emptyFolderPlaceholder',
    v_u_ativo,
    now() - interval '48 hours',
    '{"size":0,"mimetype":"application/octet-stream"}'::jsonb
  );

  insert into _ctx_b6 (k, v) values
    ('u_ativo', v_u_ativo),
    ('u_outro', v_u_outro),
    ('u_inativo', v_u_inativo),
    ('u_nao_aut', v_u_nao_aut),
    ('aluno_id', v_aluno_id),
    ('obj_aud_id', v_obj_aud_id),
    ('obj_outro_id', v_obj_outro_id);
end $$;

-- =============================================================================
-- 1. Privilégios e estrutura das funções e do gatilho
-- =============================================================================
select is(
  has_function_privilege('anon', 'public.arquivos_sem_registro(integer)', 'EXECUTE'),
  false,
  'anon nao possui EXECUTE em public.arquivos_sem_registro(integer)'
);

select is(
  has_function_privilege('authenticated', 'public.arquivos_sem_registro(integer)', 'EXECUTE'),
  true,
  'authenticated possui EXECUTE em public.arquivos_sem_registro(integer)'
);

select is(
  (
    select count(*)::int
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'arquivos_sem_registro'
      and p.provolatile = 's'
      and p.prosecdef = false
      and 'search_path=""' = any(coalesce(p.proconfig, array[]::text[]))
  ),
  1,
  'public.arquivos_sem_registro e STABLE, SECURITY INVOKER e tem search_path fixo vazio'
);

select is(
  (
    select count(*)::int
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    join pg_namespace np on np.oid = p.pronamespace
    where t.tgrelid = 'storage.objects'::regclass
      and not t.tgisinternal
      and t.tgname = 'avaliacoes_adaptadas_registrar_exclusao_audit_log'
      and np.nspname = 'private'
      and p.proname = 'registrar_exclusao_storage_avaliacoes'
      and p.prosecdef = true
      and 'search_path=""' = any(coalesce(p.proconfig, array[]::text[]))
  ),
  1,
  'Gatilho AFTER DELETE em storage.objects existe e aponta para funcao SECURITY DEFINER em private com search_path vazio'
);

select is(
  (
    select count(*)::int
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private'
      and p.proname = 'usuario_id_remocao_storage'
      and p.prosecdef = true
      and 'search_path=""' = any(coalesce(p.proconfig, array[]::text[]))
  ),
  1,
  'Funcao auxiliar private.usuario_id_remocao_storage e SECURITY DEFINER com search_path vazio'
);

select is(
  has_function_privilege('anon', 'private.registrar_exclusao_storage_avaliacoes()', 'EXECUTE')
  or has_function_privilege('anon', 'private.usuario_id_remocao_storage()', 'EXECUTE'),
  false,
  'anon nao pode executar as funcoes privadas de auditoria do Storage diretamente'
);

select is(
  has_function_privilege('authenticated', 'private.registrar_exclusao_storage_avaliacoes()', 'EXECUTE')
  or has_function_privilege('authenticated', 'private.usuario_id_remocao_storage()', 'EXECUTE'),
  false,
  'authenticated nao pode executar as funcoes privadas de auditoria do Storage diretamente'
);

-- =============================================================================
-- 2. Perfis de chamada em public.arquivos_sem_registro
-- =============================================================================
do $$
declare
  v_err text;
begin
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    perform * from public.arquivos_sem_registro();
  exception when insufficient_privilege then
    v_err := sqlstate;
  end;
  reset role;
  if v_err <> '42501' then
    raise exception 'anon conseguiu executar arquivos_sem_registro (sqlstate=%)', coalesce(v_err, 'SEM_ERRO');
  end if;
end $$;

select pass('anon e recusado (42501) ao chamar public.arquivos_sem_registro()');

do $$
declare
  v_uid uuid := (select v from _ctx_b6 where k = 'u_nao_aut');
  v_cnt int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_cnt from public.arquivos_sem_registro();
  reset role;
  if v_cnt <> 0 then
    raise exception 'Autenticado sem autorizacao recebeu % linhas (esperado 0)', v_cnt;
  end if;
end $$;

select pass('Autenticado sem autorizacao recebe zero linhas de public.arquivos_sem_registro()');

do $$
declare
  v_uid uuid := (select v from _ctx_b6 where k = 'u_inativo');
  v_cnt int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_cnt from public.arquivos_sem_registro();
  reset role;
  if v_cnt <> 0 then
    raise exception 'Autorizado inativo recebeu % linhas (esperado 0)', v_cnt;
  end if;
end $$;

select pass('Autorizado inativo recebe zero linhas de public.arquivos_sem_registro()');

do $$
declare
  v_uid uuid := (select v from _ctx_b6 where k = 'u_ativo');
  v_aluno_id uuid := (select v from _ctx_b6 where k = 'aluno_id');
  v_caminhos text[];
  v_um text[];
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select array_agg(caminho) into v_caminhos from public.arquivos_sem_registro();
  if v_caminhos <> array[
    v_aluno_id || '/2026/t1/orfao-48h.pdf',
    v_aluno_id || '/2026/t1/orfao-30h.png'
  ] then
    raise exception 'Retorno inesperado de arquivos_sem_registro(): %', v_caminhos;
  end if;

  select array_agg(caminho) into v_um from public.arquivos_sem_registro(1);
  if v_um <> array[v_aluno_id || '/2026/t1/orfao-48h.pdf'] then
    raise exception 'p_limite = 1 nao retornou apenas o mais antigo: %', v_um;
  end if;

  reset role;
end $$;

select pass('Autorizado ativo recebe somente os arquivos antigos sem linha do bucket certo, ordenados do mais antigo ao mais novo, e respeita p_limite=1');

-- =============================================================================
-- 3. Limites de p_limite (null, 0, negativo -> 200; > 1000 -> 1000)
-- =============================================================================
do $$
declare
  v_uid uuid := (select v from _ctx_b6 where k = 'u_ativo');
  v_aluno_id uuid := (select v from _ctx_b6 where k = 'aluno_id');
  v_cnt_null int;
  v_cnt_zero int;
  v_cnt_neg int;
  v_cnt_max int;
begin
  insert into storage.objects (bucket_id, name, owner, created_at, metadata)
  select
    'avaliacoes-adaptadas',
    v_aluno_id || '/2026/t1/lote-' || lpad(g::text, 4, '0') || '.pdf',
    v_uid,
    now() - interval '25 hours' - (g * interval '1 second'),
    '{"size":100,"mimetype":"application/pdf"}'::jsonb
  from generate_series(1, 1005) as g;

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into v_cnt_null from public.arquivos_sem_registro(null);
  select count(*) into v_cnt_zero from public.arquivos_sem_registro(0);
  select count(*) into v_cnt_neg  from public.arquivos_sem_registro(-10);
  select count(*) into v_cnt_max  from public.arquivos_sem_registro(5000);

  reset role;

  if v_cnt_null <> 200 or v_cnt_zero <> 200 or v_cnt_neg <> 200 or v_cnt_max <> 1000 then
    raise exception 'Limites divergentes: null=%, zero=%, neg=%, max=%', v_cnt_null, v_cnt_zero, v_cnt_neg, v_cnt_max;
  end if;
end $$;

select pass('Clamping de p_limite funciona: null/0/negativo retornam 200 e >1000 retorna 1000');

-- =============================================================================
-- 4. Preservação de storage.protect_delete() e auditoria básica
-- =============================================================================
select throws_ok(
  $$ delete from storage.objects where id = (select v from _ctx_b6 where k = 'obj_aud_id') $$,
  '42501',
  'Direct deletion from storage tables is not allowed. Use the Storage API instead.',
  'DELETE direto por SQL em storage.objects continua bloqueado por storage.protect_delete()'
);

-- Remoção em outro bucket NÃO grava linha em public.audit_log
do $$
declare
  v_obj_outro uuid := (select v from _ctx_b6 where k = 'obj_outro_id');
  v_cnt int;
begin
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where id = v_obj_outro;
  perform set_config('storage.allow_delete_query', 'false', true);

  select count(*) into v_cnt from public.audit_log where esquema = 'storage' and registro_id = v_obj_outro;
  if v_cnt <> 0 then
    raise exception 'Exclusao em outro bucket gravou % linha(s) indevida(s) em audit_log', v_cnt;
  end if;
end $$;

select pass('Exclusao em outro bucket nao gera registro em audit_log');

-- =============================================================================
-- 5. Testes do Adendo de 04/12/2026 (2ª transação da Storage API: service_role,
--    storage.allow_delete_query = 'true', request.jwt.claims só com role,
--    resolução via request.headers -> authorization Bearer <jwt>)
-- =============================================================================
create or replace function pg_temp.b64url(p_texto text)
returns text
language sql
as $$
  select rtrim(translate(regexp_replace(encode(convert_to(p_texto, 'UTF8'), 'base64'), '\s+', '', 'g'), '+/', '-_'), '=');
$$;

-- Adendo Caso 1: cabeçalho com token cujo sub é a professora ativa -> usuario_id = professora + 5 chaves exatas
do $$
declare
  v_uid uuid := (select v from _ctx_b6 where k = 'u_ativo');
  v_obj_id uuid := (select v from _ctx_b6 where k = 'obj_aud_id');
  v_tok text;
  v_audit public.audit_log%rowtype;
  v_keys text[];
begin
  delete from public.audit_log where esquema = 'storage';

  v_tok := pg_temp.b64url('{"alg":"HS256","typ":"JWT"}')
    || '.' || pg_temp.b64url(json_build_object('sub', v_uid::text, 'role', 'authenticated')::text)
    || '.assinatura_secreta_caso_1_nao_vazar';

  perform set_config('storage.allow_delete_query', 'true', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.headers', json_build_object('authorization', 'Bearer ' || v_tok)::text, true);
  set local role service_role;

  delete from storage.objects where id = v_obj_id;

  reset role;
  perform set_config('storage.allow_delete_query', 'false', true);

  select * into v_audit from public.audit_log where esquema = 'storage' and registro_id = v_obj_id;
  if v_audit.id is null or v_audit.usuario_id is distinct from v_uid then
    raise exception 'Caso 1 falhou: esperado usuario_id=%, obtido=%', v_uid, v_audit.usuario_id;
  end if;

  select array_agg(k order by k) into v_keys from jsonb_object_keys(v_audit.dados_anteriores) as k;
  if v_keys <> array['bucket_id', 'created_at', 'name', 'tamanho_bytes', 'tipo_mime'] then
    raise exception 'Chaves inesperadas em dados_anteriores: %', v_keys;
  end if;
end $$;

select pass('Adendo 1: cabecalho Bearer com sub da professora grava usuario_id = professora e apenas os 5 campos');

-- Adendo Caso 2: token com acentos UTF-8 no corpo -> usuario_id = professora
do $$
declare
  v_uid uuid := (select v from _ctx_b6 where k = 'u_ativo');
  v_aluno_id uuid := (select v from _ctx_b6 where k = 'aluno_id');
  v_obj_id uuid;
  v_tok text;
  v_got uuid;
begin
  insert into storage.objects (bucket_id, name, metadata)
  values ('avaliacoes-adaptadas', v_aluno_id || '/2026/t1/adendo-acento.pdf', '{"size":50,"mimetype":"application/pdf"}'::jsonb)
  returning id into v_obj_id;

  v_tok := pg_temp.b64url('{"alg":"HS256"}')
    || '.' || pg_temp.b64url(json_build_object('sub', v_uid::text, 'nome', 'Ana Kárla Conceição — Educação Inclusiva São Paulo')::text)
    || '.assinatura_secreta_caso_2_nao_vazar';

  perform set_config('storage.allow_delete_query', 'true', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.headers', json_build_object('authorization', 'Bearer ' || v_tok)::text, true);
  set local role service_role;

  delete from storage.objects where id = v_obj_id;

  reset role;
  perform set_config('storage.allow_delete_query', 'false', true);

  select usuario_id into v_got from public.audit_log where esquema = 'storage' and registro_id = v_obj_id;
  if v_got is distinct from v_uid then
    raise exception 'Caso 2 (acento UTF-8) falhou: esperado %, obtido %', v_uid, v_got;
  end if;
end $$;

select pass('Adendo 2: token com acentos UTF-8 no corpo decodifica corretamente e grava usuario_id = professora');

-- Adendo Caso 3: sub de UUID que não existe em auth.users -> usuario_id nulo e arquivo sai
do $$
declare
  v_aluno_id uuid := (select v from _ctx_b6 where k = 'aluno_id');
  v_obj_id uuid;
  v_tok text;
  v_audit public.audit_log%rowtype;
  v_restante int;
begin
  insert into storage.objects (bucket_id, name, metadata)
  values ('avaliacoes-adaptadas', v_aluno_id || '/2026/t1/adendo-uuid-inexistente.pdf', '{"size":50,"mimetype":"application/pdf"}'::jsonb)
  returning id into v_obj_id;

  v_tok := pg_temp.b64url('{"alg":"HS256"}')
    || '.' || pg_temp.b64url(json_build_object('sub', gen_random_uuid()::text)::text)
    || '.assinatura_secreta_caso_3_nao_vazar';

  perform set_config('storage.allow_delete_query', 'true', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.headers', json_build_object('authorization', 'Bearer ' || v_tok)::text, true);
  set local role service_role;

  delete from storage.objects where id = v_obj_id;

  reset role;
  perform set_config('storage.allow_delete_query', 'false', true);

  select count(*) into v_restante from storage.objects where id = v_obj_id;
  select * into v_audit from public.audit_log where esquema = 'storage' and registro_id = v_obj_id;

  if v_restante <> 0 or v_audit.id is null or v_audit.usuario_id is not null then
    raise exception 'Caso 3 falhou: restante=%, audit_id=%, usuario_id=%', v_restante, v_audit.id, v_audit.usuario_id;
  end if;
end $$;

select pass('Adendo 3: sub UUID inexistente em auth.users grava usuario_id nulo e permite a remocao do arquivo');

-- Adendo Caso 4: 6 leituras que falham -> usuario_id nulo e o arquivo sai em todas
do $$
declare
  v_aluno_id uuid := (select v from _ctx_b6 where k = 'aluno_id');
  v_hdr text := pg_temp.b64url('{"alg":"HS256"}');
  v_casos text[] := array[
    '',                                                                                                      -- 4a: sem request.headers
    '{"host":"127.0.0.1"}',                                                                                  -- 4b: sem authorization
    '{"authorization":"Bearer abc"}',                                                                        -- 4c: Bearer abc
    json_build_object('authorization', 'Bearer ' || v_hdr || '.!!!nao_base64!!!.sig_secreta_4d')::text,     -- 4d: 2ª parte não é base64
    json_build_object('authorization', 'Bearer ' || v_hdr || '.' || pg_temp.b64url('isto nao e json') || '.sig_secreta_4e')::text, -- 4e: 2ª parte não é JSON
    json_build_object('authorization', 'Bearer ' || v_hdr || '.' || pg_temp.b64url('{"sub":"nao-e-uuid"}') || '.sig_secreta_4f')::text -- 4f: sub não é UUID
  ];
  v_idx int;
  v_obj_id uuid;
  v_restante int;
  v_audit public.audit_log%rowtype;
begin
  for v_idx in 1..array_length(v_casos, 1) loop
    insert into storage.objects (bucket_id, name, metadata)
    values ('avaliacoes-adaptadas', v_aluno_id || '/2026/t1/adendo-falha-' || v_idx || '.pdf', '{"size":30,"mimetype":"application/pdf"}'::jsonb)
    returning id into v_obj_id;

    perform set_config('storage.allow_delete_query', 'true', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
    perform set_config('request.headers', v_casos[v_idx], true);
    set local role service_role;

    delete from storage.objects where id = v_obj_id;

    reset role;
    perform set_config('storage.allow_delete_query', 'false', true);

    select count(*) into v_restante from storage.objects where id = v_obj_id;
    select * into v_audit from public.audit_log where esquema = 'storage' and registro_id = v_obj_id;

    if v_restante <> 0 or v_audit.id is null or v_audit.usuario_id is not null then
      raise exception 'Caso 4 subcaso % falhou: restante=%, audit_id=%, usuario_id=%', v_idx, v_restante, v_audit.id, v_audit.usuario_id;
    end if;
  end loop;
end $$;

select pass('Adendo 4: todas as 6 falhas de cabecalho/token gravam usuario_id nulo sem derrubar a remocao');

-- Adendo Caso 5: auth.uid() presente E cabeçalho apontando para outra pessoa -> vale auth.uid()
do $$
declare
  v_u_ativo uuid := (select v from _ctx_b6 where k = 'u_ativo');
  v_u_outro uuid := (select v from _ctx_b6 where k = 'u_outro');
  v_aluno_id uuid := (select v from _ctx_b6 where k = 'aluno_id');
  v_obj_id uuid;
  v_tok_outro text;
  v_got uuid;
begin
  insert into storage.objects (bucket_id, name, metadata)
  values ('avaliacoes-adaptadas', v_aluno_id || '/2026/t1/adendo-precedencia.pdf', '{"size":40,"mimetype":"application/pdf"}'::jsonb)
  returning id into v_obj_id;

  v_tok_outro := pg_temp.b64url('{"alg":"HS256"}')
    || '.' || pg_temp.b64url(json_build_object('sub', v_u_outro::text)::text)
    || '.assinatura_secreta_caso_5_nao_vazar';

  perform set_config('storage.allow_delete_query', 'true', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_u_ativo::text, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('authorization', 'Bearer ' || v_tok_outro)::text, true);
  set local role authenticated;

  delete from storage.objects where id = v_obj_id;

  reset role;
  perform set_config('storage.allow_delete_query', 'false', true);

  select usuario_id into v_got from public.audit_log where esquema = 'storage' and registro_id = v_obj_id;
  if v_got is distinct from v_u_ativo then
    raise exception 'Caso 5 (precedencia auth.uid) falhou: esperado %, obtido %', v_u_ativo, v_got;
  end if;
end $$;

select pass('Adendo 5: quando auth.uid() esta presente, ele prevalece sobre o cabecalho authorization');

-- Adendo Caso 6: em nenhum caso o token ou assinatura aparece nas linhas de audit_log
select is(
  (
    select count(*)::int
    from public.audit_log
    where pg_catalog.to_jsonb(audit_log)::text ~* '(Bearer|eyJhbGci|assinatura_secreta|sig_secreta)'
  ),
  0,
  'Adendo 6: nenhum texto de token, cabecalho ou assinatura aparece em public.audit_log'
);

-- =============================================================================
-- 6. Integridade dos gatilhos nativos de storage.objects e assinatura da RPC
-- =============================================================================
select is(
  (
    select count(*)::int
    from pg_trigger
    where tgrelid = 'storage.objects'::regclass
      and not tgisinternal
      and tgname in ('protect_objects_delete', 'update_objects_updated_at')
  ),
  2,
  'Gatilhos nativos do Supabase em storage.objects (protect_objects_delete e update_objects_updated_at) seguem intactos'
);

select is(
  (
    select count(*)::int
    from pg_trigger
    where tgrelid = 'storage.objects'::regclass
      and not tgisinternal
  ),
  3,
  'storage.objects possui exatamente os 2 gatilhos nativos mais 1 gatilho de auditoria'
);

select is(
  (select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname = 'arquivos_sem_registro'),
  1,
  'Existe apenas uma assinatura de public.arquivos_sem_registro'
);

-- Confere também JSON inválido em request.headers (não derruba remoção) e len%4=1 em base64url
do $$
declare
  v_aluno_id uuid := (select v from _ctx_b6 where k = 'aluno_id');
  v_obj1 uuid;
  v_obj2 uuid;
begin
  insert into storage.objects (bucket_id, name) values ('avaliacoes-adaptadas', v_aluno_id || '/2026/t1/json-quebrado.pdf') returning id into v_obj1;
  insert into storage.objects (bucket_id, name) values ('avaliacoes-adaptadas', v_aluno_id || '/2026/t1/b64-mod1.pdf') returning id into v_obj2;

  perform set_config('storage.allow_delete_query', 'true', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;

  perform set_config('request.headers', '{nao-json', true);
  delete from storage.objects where id = v_obj1;

  perform set_config('request.headers', '{"authorization":"Bearer aaa.abcde.sig"}', true); -- length 5 (%4 = 1)
  delete from storage.objects where id = v_obj2;

  reset role;
  perform set_config('storage.allow_delete_query', 'false', true);
end $$;

select pass('Adendo extra: request.headers nao-JSON e base64url com tamanho invalido (mod 4 = 1) tambem nao derrubam a remocao');

select is(
  (select count(*)::int from public.audit_log where esquema = 'storage' and dados_anteriores ? 'owner'),
  0,
  'dados_anteriores nao inclui owner (apenas os 5 campos combinados)'
);

select * from finish();

rollback;
