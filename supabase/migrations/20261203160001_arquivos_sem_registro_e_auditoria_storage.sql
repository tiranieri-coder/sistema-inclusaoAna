-- Migration B6: Listagem segura de arquivos sem registro no bucket e auditoria de remoção no Storage
-- 1a. Função `public.arquivos_sem_registro(p_limite integer default 200)` (STABLE, SECURITY INVOKER)
--     Lista apenas arquivos reais do bucket `avaliacoes-adaptadas` criados há mais de 24 horas
--     que não possuem linha correspondente em `public.avaliacoes`.
--     A remoção efetiva continua sendo feita exclusivamente pela Storage API no site (nunca por SQL).
-- 1b. Gatilho AFTER DELETE em `storage.objects` (funções em `private`) gravando em `public.audit_log`
--     toda remoção de arquivo do bucket `avaliacoes-adaptadas`, sem tocar em `storage.protect_delete()`.
--     Resolução de `usuario_id` conforme Adendo de 04/12/2026:
--       (1) `auth.uid()`, se não for nulo;
--       (2) `sub` do JWT em `request.headers.authorization` (`Bearer <jwt>`, base64url UTF-8),
--           aceito apenas se for UUID válido existente em `auth.users` (a assinatura já foi validada
--           pela Storage API antes de abrir a transação);
--       (3) nulo em qualquer ausência/falha, sem nunca impedir a remoção nem expor/gravar o token.

-- =============================================================================
-- 1a. Função public.arquivos_sem_registro(p_limite integer default 200)
-- =============================================================================
create or replace function public.arquivos_sem_registro(
  p_limite integer default 200
)
returns table (
  caminho text,
  criado_em timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    o.name as caminho,
    o.created_at as criado_em
  from storage.objects o
  where o.bucket_id = 'avaliacoes-adaptadas'
    and o.name is not null
    and pg_catalog.btrim(o.name) <> ''
    and pg_catalog.right(o.name, 1) <> '/'
    and o.name not like '%.emptyFolderPlaceholder'
    and coalesce((pg_catalog.to_jsonb(o) ->> 'is_delete_marker')::boolean, false) = false
    and (pg_catalog.to_jsonb(o) ->> 'archived_at') is null
    and o.created_at is not null
    and o.created_at < pg_catalog.now() - interval '24 hours'
    and not exists (
      select 1
      from public.avaliacoes a
      where a.caminho_arquivo = o.name
    )
  order by o.created_at asc, o.name asc
  limit case
    when p_limite is null or p_limite < 1 then 200
    when p_limite > 1000 then 1000
    else p_limite
  end;
$$;

revoke all on function public.arquivos_sem_registro(integer) from public, anon, service_role;
grant execute on function public.arquivos_sem_registro(integer) to authenticated;

comment on function public.arquivos_sem_registro(integer) is
  'Lista arquivos reais do bucket avaliacoes-adaptadas criados ha mais de 24h sem linha em public.avaliacoes (mais antigos primeiro; limite 1..1000, padrao 200). Respeita RLS via SECURITY INVOKER.';

-- =============================================================================
-- 1b. Função auxiliar privada: private.usuario_id_remocao_storage()
-- Determina quem pediu a remoção do objeto no Storage sem jamais falhar nem expor o token:
--   1) auth.uid(), quando presente;
--   2) sub do Bearer JWT em request.headers->authorization (2ª transação da Storage API),
--      decodificado de base64url em UTF-8, aceito somente se for UUID válido presente em auth.users;
--   3) null em rotinas administrativas/painel ou qualquer falha de leitura.
-- =============================================================================
create or replace function private.usuario_id_remocao_storage()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_headers_raw text;
  v_headers jsonb;
  v_auth text;
  v_jwt text;
  v_partes text[];
  v_b64 text;
  v_b64_std text;
  v_bytes bytea;
  v_json_texto text;
  v_payload jsonb;
  v_sub text;
begin
  v_uid := (select auth.uid());
  if v_uid is not null then
    return v_uid;
  end if;

  begin
    v_headers_raw := nullif(
      pg_catalog.btrim(pg_catalog.current_setting('request.headers', true)),
      ''
    );
    if v_headers_raw is null then
      return null;
    end if;

    v_headers := v_headers_raw::jsonb;
    if pg_catalog.jsonb_typeof(v_headers) <> 'object' then
      return null;
    end if;

    v_auth := coalesce(
      v_headers ->> 'authorization',
      v_headers ->> 'Authorization'
    );
    if v_auth is null then
      return null;
    end if;

    v_auth := pg_catalog.btrim(v_auth);
    if v_auth !~* '^Bearer\s+\S+$' then
      return null;
    end if;

    v_jwt := pg_catalog.regexp_replace(v_auth, '^Bearer\s+', '', 'i');
    v_partes := pg_catalog.string_to_array(v_jwt, '.');
    if pg_catalog.array_length(v_partes, 1) <> 3 then
      return null;
    end if;

    v_b64 := v_partes[2];
    if v_b64 is null or v_b64 = '' or v_b64 !~ '^[A-Za-z0-9_-]+$' then
      return null;
    end if;

    v_b64_std := pg_catalog.translate(v_b64, '-_', '+/');
    case pg_catalog.length(v_b64_std) % 4
      when 0 then null;
      when 2 then v_b64_std := v_b64_std || '==';
      when 3 then v_b64_std := v_b64_std || '=';
      else return null;
    end case;

    v_bytes := pg_catalog.decode(v_b64_std, 'base64');
    v_json_texto := pg_catalog.convert_from(v_bytes, 'UTF8');
    v_payload := v_json_texto::jsonb;

    if pg_catalog.jsonb_typeof(v_payload) <> 'object' then
      return null;
    end if;

    v_sub := nullif(pg_catalog.btrim(v_payload ->> 'sub'), '');
    if v_sub is null or v_sub !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return null;
    end if;

    v_uid := v_sub::uuid;

    if exists (
      select 1
      from auth.users u
      where u.id = v_uid
    ) then
      return v_uid;
    end if;

    return null;
  exception
    when others then
      return null;
  end;
end;
$$;

revoke all on function private.usuario_id_remocao_storage() from public, anon, authenticated;
grant execute on function private.usuario_id_remocao_storage() to postgres, service_role;

comment on function private.usuario_id_remocao_storage() is
  'Resolve o usuario_id da remocao no Storage: auth.uid() ou, se nulo, sub do Bearer JWT em request.headers validado contra auth.users (sem gravar nem exibir o token).';

-- =============================================================================
-- 1c. Gatilho AFTER DELETE em storage.objects para `avaliacoes-adaptadas`
-- =============================================================================
create or replace function private.registrar_exclusao_storage_avaliacoes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tamanho_texto text;
  v_tamanho_bytes bigint;
  v_usuario_id uuid;
begin
  if old.bucket_id is distinct from 'avaliacoes-adaptadas' then
    return null;
  end if;

  v_tamanho_texto := coalesce(
    old.metadata ->> 'size',
    old.metadata ->> 'contentLength'
  );

  if v_tamanho_texto is not null and v_tamanho_texto ~ '^\d+$' then
    v_tamanho_bytes := v_tamanho_texto::bigint;
  else
    v_tamanho_bytes := null;
  end if;

  v_usuario_id := private.usuario_id_remocao_storage();

  insert into public.audit_log (
    esquema,
    tabela,
    operacao,
    registro_id,
    dados_anteriores,
    dados_novos,
    usuario_id,
    criado_em
  )
  values (
    'storage',
    'objects',
    'DELETE',
    old.id,
    pg_catalog.jsonb_build_object(
      'bucket_id', old.bucket_id,
      'name', old.name,
      'created_at', old.created_at,
      'tamanho_bytes', v_tamanho_bytes,
      'tipo_mime', old.metadata ->> 'mimetype'
    ),
    null,
    v_usuario_id,
    pg_catalog.now()
  );

  return null;
end;
$$;

revoke all on function private.registrar_exclusao_storage_avaliacoes() from public, anon, authenticated;
grant execute on function private.registrar_exclusao_storage_avaliacoes() to postgres, service_role;

comment on function private.registrar_exclusao_storage_avaliacoes() is
  'Grava em public.audit_log toda remocao de objeto do bucket avaliacoes-adaptadas (AFTER DELETE em storage.objects).';

create trigger avaliacoes_adaptadas_registrar_exclusao_audit_log
  after delete on storage.objects
  for each row
  when (old.bucket_id = 'avaliacoes-adaptadas')
  execute function private.registrar_exclusao_storage_avaliacoes();
