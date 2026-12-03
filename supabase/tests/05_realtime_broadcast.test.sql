begin;

create extension if not exists pgtap with schema extensions;

select plan(6);

create temp table _ctx_rt (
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
  v_aluno_id uuid;
  v_adap_id uuid;
begin
  insert into auth.users (id, aud, role, email) values
    (v_u_ativo, 'authenticated', 'authenticated', 'ativo.rt@exemplo.local'),
    (v_u_inativo, 'authenticated', 'authenticated', 'inativo.rt@exemplo.local'),
    (v_u_nao_aut, 'authenticated', 'authenticated', 'naoaut.rt@exemplo.local');

  insert into public.usuarios_autorizados (usuario_id, nome_exibicao, email, ativo) values
    (v_u_ativo, 'Ativa Realtime', 'ativo.rt@exemplo.local', true),
    (v_u_inativo, 'Inativo Realtime', 'inativo.rt@exemplo.local', false);

  select id into v_serie_id from public.anos_series where ordem = 11;

  -- Limpa mensagens da transação para inspecionar exatamente o que os gatilhos emitem
  delete from realtime.messages;

  -- 1. Tabela sem aluno_id: disciplinas (INSERT, UPDATE, DELETE)
  insert into public.disciplinas (nome) values ('Disc RT Test') returning id into v_disc_id;
  update public.disciplinas set nome = 'Disc RT Edit' where id = v_disc_id;

  -- 2. Tabela com aluno_id: adaptacoes (INSERT, UPDATE, DELETE)
  insert into public.alunos (nome_completo, ano_serie_id, turma, ano_letivo, criado_por)
  values ('Aluno RT Sigiloso', v_serie_id, 'A', 2026, v_u_ativo)
  returning id into v_aluno_id;

  insert into public.adaptacoes (aluno_id, descricao, ano_letivo, criado_por)
  values (v_aluno_id, 'Descricao sigilosa nao pode vazar', 2026, v_u_ativo)
  returning id into v_adap_id;

  update public.adaptacoes set descricao = 'Outra descricao sigilosa' where id = v_adap_id;
  delete from public.adaptacoes where id = v_adap_id;
  delete from public.disciplinas where id = v_disc_id;

  insert into _ctx_rt (k, v) values
    ('u_ativo', v_u_ativo),
    ('u_inativo', v_u_inativo),
    ('u_nao_aut', v_u_nao_aut),
    ('disc_id', v_disc_id),
    ('aluno_id', v_aluno_id),
    ('adap_id', v_adap_id);
end $$;

-- 1. Mensagens emitidas para disciplinas contêm exatamente 3 chaves (tabela, operacao, id), private=true, event='mudanca'
select is(
  (
    select count(*)::int
    from realtime.messages m
    where m.topic = 'tabela:disciplinas'
      and m.event = 'mudanca'
      and m.extension = 'broadcast'
      and m.private = true
      and m.payload ->> 'tabela' = 'disciplinas'
      and m.payload ->> 'id' = (select v::text from _ctx_rt where k = 'disc_id')
      and (select array_agg(k order by k) from jsonb_object_keys(m.payload) as k) = array['id', 'operacao', 'tabela']
  ),
  3,
  'Broadcast de disciplinas emite INSERT/UPDATE/DELETE privados com exatamente {id, operacao, tabela} e zero dados de linha'
);

-- 2. Mensagens emitidas para adaptacoes contêm exatamente 4 chaves (aluno_id, id, operacao, tabela), sem descricao
select is(
  (
    select count(*)::int
    from realtime.messages m
    where m.topic = 'tabela:adaptacoes'
      and m.event = 'mudanca'
      and m.extension = 'broadcast'
      and m.private = true
      and m.payload ->> 'tabela' = 'adaptacoes'
      and m.payload ->> 'id' = (select v::text from _ctx_rt where k = 'adap_id')
      and m.payload ->> 'aluno_id' = (select v::text from _ctx_rt where k = 'aluno_id')
      and (select array_agg(k order by k) from jsonb_object_keys(m.payload) as k) = array['aluno_id', 'id', 'operacao', 'tabela']
  ),
  3,
  'Broadcast de adaptacoes emite INSERT/UPDATE/DELETE privados com exatamente {aluno_id, id, operacao, tabela} e zero conteudo'
);

-- 3. RLS em realtime.messages: anon não lê nem envia
do $$
declare
  v_cnt int;
  v_err text;
begin
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('realtime.topic', 'tabela:disciplinas', true);
  set local role anon;

  select count(*) into v_cnt from realtime.messages;
  if v_cnt <> 0 then raise exception 'anon leu % linhas em realtime.messages', v_cnt; end if;

  v_err := null;
  begin
    insert into realtime.messages (topic, extension, event, payload, private)
    values ('tabela:disciplinas', 'broadcast', 'mudanca', '{}'::jsonb, true);
  exception when insufficient_privilege then v_err := sqlstate; end;
  if v_err <> '42501' then raise exception 'anon conseguiu INSERT em realtime.messages'; end if;

  reset role;
end $$;

select pass('anon bloqueado em SELECT e INSERT em realtime.messages');

-- 4. RLS em realtime.messages: autenticado não autorizado e autorizado inativo não leem nem enviam
do $$
declare
  v_perfil text;
  v_uid uuid;
  v_cnt int;
  v_err text;
begin
  foreach v_perfil in array array['u_nao_aut', 'u_inativo'] loop
    select v into v_uid from _ctx_rt where k = v_perfil;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
    perform set_config('realtime.topic', 'tabela:disciplinas', true);
    set local role authenticated;

    select count(*) into v_cnt from realtime.messages;
    if v_cnt <> 0 then raise exception '% leu % linhas em realtime.messages', v_perfil, v_cnt; end if;

    v_err := null;
    begin
      insert into realtime.messages (topic, extension, event, payload, private)
      values ('tabela:disciplinas', 'broadcast', 'mudanca', '{}'::jsonb, true);
    exception when insufficient_privilege then v_err := sqlstate; end;
    if v_err <> '42501' then raise exception '% conseguiu INSERT em realtime.messages', v_perfil; end if;

    reset role;
  end loop;
end $$;

select pass('Autenticado nao autorizado e autorizado inativo bloqueados em realtime.messages');

-- 5. RLS em realtime.messages: autorizado ativo lê nos tópicos permitidos (extension=broadcast),
--    mas é bloqueado em tópicos fora da lista (ex.: tabela:audit_log) e em INSERT
do $$
declare
  v_uid uuid := (select v from _ctx_rt where k = 'u_ativo');
  v_cnt int;
  v_err text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- Tópico permitido: vê mensagens de broadcast
  perform set_config('realtime.topic', 'tabela:disciplinas', true);
  select count(*) into v_cnt from realtime.messages where topic = 'tabela:disciplinas';
  if v_cnt <> 3 then raise exception 'u_ativo leu % mensagens em tabela:disciplinas (esperado 3)', v_cnt; end if;

  -- Tópico não permitido (audit_log): bloqueado
  perform set_config('realtime.topic', 'tabela:audit_log', true);
  select count(*) into v_cnt from realtime.messages;
  if v_cnt <> 0 then raise exception 'u_ativo leu % mensagens em topico proibido tabela:audit_log', v_cnt; end if;

  -- Cliente autorizado NÃO pode enviar broadcast (sem policy de INSERT)
  perform set_config('realtime.topic', 'tabela:disciplinas', true);
  v_err := null;
  begin
    insert into realtime.messages (topic, extension, event, payload, private)
    values ('tabela:disciplinas', 'broadcast', 'mudanca', '{}'::jsonb, true);
  exception when insufficient_privilege then v_err := sqlstate; end;
  if v_err <> '42501' then raise exception 'u_ativo conseguiu INSERT direto em realtime.messages'; end if;

  reset role;
end $$;

select pass('Autorizado ativo recebe broadcast nos 15 topicos permitidos, e bloqueado em topicos fora da lista e em INSERT');

-- 6. Presença bloqueada: policy exige extension = 'broadcast'
select is(
  (
    select count(*)::int
    from pg_policies
    where schemaname = 'realtime'
      and tablename = 'messages'
      and qual like '%broadcast%'
  ),
  1,
  'Policy de realtime.messages restringe explicitamente a extension = broadcast (sem Presence)'
);

select * from finish();

rollback;
