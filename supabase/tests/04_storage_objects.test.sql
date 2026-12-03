begin;

create extension if not exists pgtap with schema extensions;

select * from no_plan();

create temp table _ctx_st (
  k text primary key,
  v uuid not null
) on commit drop;

do $$
declare
  v_u_ativo uuid := gen_random_uuid();
  v_u_inativo uuid := gen_random_uuid();
  v_u_nao_aut uuid := gen_random_uuid();
  v_obj_id uuid;
begin
  insert into auth.users (id, aud, role, email) values
    (v_u_ativo, 'authenticated', 'authenticated', 'ativo.st@exemplo.local'),
    (v_u_inativo, 'authenticated', 'authenticated', 'inativo.st@exemplo.local'),
    (v_u_nao_aut, 'authenticated', 'authenticated', 'naoaut.st@exemplo.local');

  insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email, ativo) values
    (v_u_ativo, 'Ativa Storage', 'ativo.st@exemplo.local', true),
    (v_u_inativo, 'Inativo Storage', 'inativo.st@exemplo.local', false);

  -- Objeto fictício pré-existente no bucket privado avaliacoes-adaptadas
  insert into storage.objects (bucket_id, name, owner, metadata)
  values (
    'avaliacoes-adaptadas',
    'aluno-teste/2026/t1/inicial.pdf',
    v_u_ativo,
    '{"mimetype":"application/pdf","size":1024}'::jsonb
  ) returning id into v_obj_id;

  -- Outro bucket fictício para provar que as policies são restritas a avaliacoes-adaptadas
  insert into storage.buckets (id, name, public)
  values ('outro-bucket-teste', 'outro-bucket-teste', false);

  insert into storage.objects (bucket_id, name, owner)
  values ('outro-bucket-teste', 'sigilo.pdf', v_u_ativo);

  insert into _ctx_st (k, v) values
    ('u_ativo', v_u_ativo),
    ('u_inativo', v_u_inativo),
    ('u_nao_aut', v_u_nao_aut),
    ('obj_id', v_obj_id);
end $$;

-- Simula o contexto transacional da Storage API para exercitar a policy de DELETE sem esbarrar no gatilho protect_delete
select set_config('storage.allow_delete_query', 'true', true);

-- =============================================================================
-- 1. ANON no storage.objects (bucket avaliacoes-adaptadas): bloqueado em tudo
-- =============================================================================
do $$
declare
  v_cnt int;
  v_rows int;
  v_err text;
begin
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;

  select count(*) into v_cnt from storage.objects where bucket_id = 'avaliacoes-adaptadas';
  if v_cnt <> 0 then raise exception 'anon leu % objetos em avaliacoes-adaptadas', v_cnt; end if;

  v_err := null;
  begin
    insert into storage.objects (bucket_id, name) values ('avaliacoes-adaptadas', 'anon/a.pdf');
  exception when insufficient_privilege then v_err := sqlstate; end;
  if v_err <> '42501' then raise exception 'anon conseguiu INSERT em storage.objects'; end if;

  update storage.objects set metadata = '{}'::jsonb where bucket_id = 'avaliacoes-adaptadas';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'anon conseguiu UPDATE em storage.objects'; end if;

  delete from storage.objects where bucket_id = 'avaliacoes-adaptadas';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'anon conseguiu DELETE em storage.objects'; end if;

  reset role;
end $$;

select pass('anon nao le, nao envia, nao altera e nao remove em storage.objects (avaliacoes-adaptadas)');

-- =============================================================================
-- 2. AUTENTICADO NÃO AUTORIZADO e AUTORIZADO INATIVO: bloqueados em tudo
-- =============================================================================
do $$
declare
  v_perfil text;
  v_uid uuid;
  v_cnt int;
  v_rows int;
  v_err text;
begin
  foreach v_perfil in array array['u_nao_aut', 'u_inativo'] loop
    select v into v_uid from _ctx_st where k = v_perfil;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
    set local role authenticated;

    select count(*) into v_cnt from storage.objects where bucket_id = 'avaliacoes-adaptadas';
    if v_cnt <> 0 then raise exception '% leu % objetos em avaliacoes-adaptadas', v_perfil, v_cnt; end if;

    v_err := null;
    begin
      insert into storage.objects (bucket_id, name) values ('avaliacoes-adaptadas', v_perfil || '/a.pdf');
    exception when insufficient_privilege then v_err := sqlstate; end;
    if v_err <> '42501' then raise exception '% conseguiu INSERT em storage.objects', v_perfil; end if;

    update storage.objects set metadata = '{}'::jsonb where bucket_id = 'avaliacoes-adaptadas';
    get diagnostics v_rows = row_count;
    if v_rows <> 0 then raise exception '% conseguiu UPDATE em storage.objects', v_perfil; end if;

    delete from storage.objects where bucket_id = 'avaliacoes-adaptadas';
    get diagnostics v_rows = row_count;
    if v_rows <> 0 then raise exception '% conseguiu DELETE em storage.objects', v_perfil; end if;

    reset role;
  end loop;
end $$;

select pass('Autenticado nao autorizado e autorizado inativo bloqueados em storage.objects (avaliacoes-adaptadas)');

-- =============================================================================
-- 3. AUTORIZADO ATIVO: lê, envia, substitui (UPDATE) e remove em avaliacoes-adaptadas,
--    mas NÃO acessa objetos de outro bucket
-- =============================================================================
do $$
declare
  v_uid uuid := (select v from _ctx_st where k = 'u_ativo');
  v_cnt int;
  v_novo_id uuid;
  v_err text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- Lê o objeto inicial
  select count(*) into v_cnt from storage.objects where bucket_id = 'avaliacoes-adaptadas';
  if v_cnt <> 1 then raise exception 'u_ativo nao leu objeto inicial em avaliacoes-adaptadas (cnt=%)', v_cnt; end if;

  -- Envia novo objeto
  insert into storage.objects (bucket_id, name, owner, metadata)
  values ('avaliacoes-adaptadas', 'aluno-teste/2026/t1/novo.pdf', v_uid, '{"mimetype":"application/pdf"}'::jsonb)
  returning id into v_novo_id;

  -- Substitui (UPDATE)
  update storage.objects
     set metadata = '{"mimetype":"application/pdf","size":2048}'::jsonb
   where id = v_novo_id;

  -- Remove (DELETE)
  delete from storage.objects where id = v_novo_id;

  -- Não acessa outro bucket
  select count(*) into v_cnt from storage.objects where bucket_id = 'outro-bucket-teste';
  if v_cnt <> 0 then raise exception 'u_ativo conseguiu ler objeto de outro bucket'; end if;

  v_err := null;
  begin
    insert into storage.objects (bucket_id, name) values ('outro-bucket-teste', 'intrusao.pdf');
  exception when insufficient_privilege then v_err := sqlstate; end;
  if v_err <> '42501' then raise exception 'u_ativo conseguiu INSERT em outro bucket'; end if;

  reset role;
end $$;

select pass('Autorizado ativo le, envia, substitui e remove em avaliacoes-adaptadas e fica restrito a esse bucket');

select * from finish();

rollback;
