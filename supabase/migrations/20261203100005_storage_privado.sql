-- Migration B2-05 (Req 5): Bucket privado de Storage para avaliações adaptadas e policies
-- - Bucket `avaliacoes-adaptadas` privado (public = false), limite de 10 MiB (10.485.760 bytes)
-- - Tipos MIME permitidos: application/pdf, image/jpeg, image/png, image/webp
-- - Policies explícitas em storage.objects restritas a `authenticated` ativo em `usuarios_autorizados`
-- - Nenhuma policy para `anon`; leitura apenas via URL assinada de curta duração

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'avaliacoes-adaptadas',
  'avaliacoes-adaptadas',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy avaliacoes_adaptadas_select_autorizado
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'avaliacoes-adaptadas'
    and (select private.usuario_autorizado())
  );

create policy avaliacoes_adaptadas_insert_autorizado
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avaliacoes-adaptadas'
    and (select private.usuario_autorizado())
  );

create policy avaliacoes_adaptadas_update_autorizado
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avaliacoes-adaptadas'
    and (select private.usuario_autorizado())
  )
  with check (
    bucket_id = 'avaliacoes-adaptadas'
    and (select private.usuario_autorizado())
  );

create policy avaliacoes_adaptadas_delete_autorizado
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avaliacoes-adaptadas'
    and (select private.usuario_autorizado())
  );
