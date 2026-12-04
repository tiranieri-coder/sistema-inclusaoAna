# Relatório de Entrega — Tarefa B6 (Arquivos sem registro no bucket e auditoria da remoção de arquivos)

**Agente:** Antigravity (back-end)  
**Data:** 04/12/2026  
**Status:** Entregue e validada em Supabase local (banco local resetado para o estado do `seed.sql` e bucket vazio; sem aplicação no projeto real e sem commits)

---

## 1. O que foi feito

1. **Migration nova — `supabase/migrations/20261203160001_arquivos_sem_registro_e_auditoria_storage.sql`** (nenhuma migration antiga foi alterada):
   - **`public.arquivos_sem_registro(p_limite integer default 200)`** (`LANGUAGE sql`, `STABLE`, `SECURITY INVOKER`, `SET search_path = ''`):
     - Devolve `(caminho text, criado_em timestamptz)` somente para objetos de `storage.objects` em `bucket_id = 'avaliacoes-adaptadas'` criados há **mais de 24 horas** (`o.created_at < pg_catalog.now() - interval '24 hours'`), sem linha correspondente em `public.avaliacoes` (`a.caminho_arquivo = o.name`), e apenas arquivos reais ativos (ignorando placeholders `.emptyFolderPlaceholder`, marcadores de exclusão `is_delete_marker` e versões arquivadas `archived_at` via `to_jsonb(o)`, mantendo compatibilidade entre versões do Storage).
     - Ordenação do mais antigo para o mais novo (`o.created_at asc, o.name asc`) e limite limitado ao intervalo `1..1000` (`null` ou `< 1` → `200`; `> 1000` → `1000`).
     - `EXECUTE` concedido apenas a `authenticated` (`anon`, `public` e `service_role` revogados). Por ser `SECURITY INVOKER`, reutiliza integralmente as policies da B2 em `storage.objects` e `public.avaliacoes`: autenticado sem autorização e autorizado inativo recebem `0` linhas (`[]`), e apenas autorizado ativo recebe os arquivos elegíveis.
   - **Função auxiliar privada `private.usuario_id_remocao_storage()`** (`LANGUAGE plpgsql`, `STABLE`, `SECURITY DEFINER`, `SET search_path = ''`, sem `EXECUTE` para `public`, `anon` ou `authenticated`):
     - Escolhemos isolar a resolução de `usuario_id` em uma função auxiliar dedicada em `private` para manter `private.registrar_exclusao_storage_avaliacoes()` enxuta, legível e auditável de forma independente.
     - Implementa a ordem definida no **Adendo de 04/12/2026**:
       1. `(select auth.uid())`, quando não nulo;
       2. senão, o claim `sub` extraído da 2ª parte (base64url sem preenchimento, decodificada em UTF-8 via `pg_catalog.convert_from(pg_catalog.decode(...), 'UTF8')`) do token `Bearer <jwt>` em `request.headers.authorization`, aceito somente se tiver formato UUID válido e existir em `auth.users`;
       3. senão (ou diante de qualquer erro em bloco `exception when others then return null`), retorna `null` sem jamais impedir a remoção e sem nunca gravar nem exibir o token ou os cabeçalhos.
   - **Gatilho `avaliacoes_adaptadas_registrar_exclusao_audit_log`** (`AFTER DELETE ON storage.objects FOR EACH ROW WHEN (old.bucket_id = 'avaliacoes-adaptadas')`) executando `private.registrar_exclusao_storage_avaliacoes()` (`SECURITY DEFINER`, `SET search_path = ''`, sem `EXECUTE` para `public`, `anon` ou `authenticated`):
     - Grava em `public.audit_log`: `esquema = 'storage'`, `tabela = 'objects'`, `operacao = 'DELETE'`, `registro_id = old.id`, `dados_novos = null`, `usuario_id = private.usuario_id_remocao_storage()` e `dados_anteriores` contendo **exclusivamente** `{ bucket_id, name, created_at, tamanho_bytes, tipo_mime }`.
     - Nenhum objeto nativo do Supabase (`storage.protect_delete()`, `update_objects_updated_at`, policies) foi alterado.
2. **Testes pgTAP — `supabase/tests/06_arquivos_sem_registro.test.sql` (25 asserções; testes `01` a `05` inalterados):**
   - Cobre todos os cenários do item 2 (arquivo antigo sem linha, antigo com linha, recente sem linha, outro bucket, `is_delete_marker`/placeholder, ordenação, clamping `1`/`null`/`0`/negativo/`>1000`, 4 perfis de chamada, estrutura e privilégios do gatilho/funções) **e** todos os 6 cenários do Adendo de 04/12/2026 (token válido da professora, token com acentos UTF-8, `sub` UUID inexistente, todas as falhas de leitura sem derrubar a remoção, precedência de `auth.uid()` sobre o cabeçalho, ausência total do token em `audit_log` e ausência de `owner` em `dados_anteriores`).
3. **Tipos e contrato:**
   - `src/types/database.ts` regerado via `npm.cmd run tipos:banco` (UTF-8 sem BOM, LF, determinístico), expondo `arquivos_sem_registro` em `Functions`.
   - `docs/contrato-dados.md` atualizado para a **versão 1.3** (seções 1, 4.2, 6.1, 6.2 e nova subseção **6.3.1** com assinatura, regras e protocolo para a O9).

---

## 2. Evidências de validação

### 2.1. `npx.cmd --yes supabase db reset` e `npx.cmd --yes supabase test db`

- **`supabase db reset`:** aplicou do zero todas as 14 migrations + `supabase/seed.sql` sem erros (`Finished supabase db reset on branch main.`).
- **`supabase test db`:**
```text
Target: local stack (127.0.0.1:54322)
supabase/tests/01_estrutura_e_privilegios.test.sql .. ok
supabase/tests/02_rls_todas_as_tabelas.test.sql ..... ok
supabase/tests/03_autoria_e_auditoria.test.sql ...... ok
supabase/tests/04_storage_objects.test.sql .......... ok
supabase/tests/05_realtime_broadcast.test.sql ....... ok
supabase/tests/06_arquivos_sem_registro.test.sql .... ok
All tests successful.
Files=6, Tests=61,  1 wallclock secs
Result: PASS
```
- **`npx.cmd --yes supabase db lint`:** `No schema errors found` (`extensions`, `private`, `public`).
- **`npx.cmd --yes supabase db advisors`:** `No issues found` (`"results": []`).

### 2.2. Prova com a Storage API real (duas rotas de exclusão, RPC nos 4 perfis e bloqueio de SQL direto — sem tokens)

Com as sessões autenticadas locais das contas fictícias do `seed.sql` (`professora.ficticia@exemplo.test` — `00000000-0000-4000-a000-000000000001`, `inativa.ficticia@exemplo.test` e `sem.acesso@exemplo.test`):

1. **Envio e preparo:** enviados 3 PDFs fictícios de 45 bytes pela Storage API (`POST /storage/v1/object/avaliacoes-adaptadas/<caminho>`):
   - `10000000-0000-4000-a000-000000000001/2026/t1/b6-antigo-orfao.pdf` (sem linha em `avaliacoes`, envelhecido em `36 hours`);
   - `10000000-0000-4000-a000-000000000001/2026/t1/b6-antigo-com-linha.pdf` (com linha gravada em `public.avaliacoes`, envelhecido em `36 hours`);
   - `10000000-0000-4000-a000-000000000001/2026/t1/b6-recente-orfao.pdf` (recente `< 24h`, sem linha).
2. **Chamada `POST /rest/v1/rpc/arquivos_sem_registro`:**
   - `anon` (sem sessão): `HTTP 401` (execução recusada).
   - `sem.acesso@exemplo.test`: `HTTP 200`, retorno `[]`.
   - `inativa.ficticia@exemplo.test`: `HTTP 200`, retorno `[]`.
   - `professora.ficticia@exemplo.test`: `HTTP 200`, retornou **exclusivamente** o órfão antigo:
     ```json
     [
       {
         "caminho": "10000000-0000-4000-a000-000000000001/2026/t1/b6-antigo-orfao.pdf",
         "criado_em": "2026-12-03T01:06:39.647867+00:00"
       }
     ]
     ```
3. **Rota 1 — Remoção de um arquivo (`DELETE /storage/v1/object/avaliacoes-adaptadas/10000000-0000-4000-a000-000000000001/2026/t1/b6-antigo-orfao.pdf`):**
   - Resposta HTTP `200`; consulta a `GET /rest/v1/audit_log?esquema=eq.storage&tabela=eq.objects&operacao=eq.DELETE` retornou **1 linha**:
     ```json
     {
       "id": "828392f3-ca15-4561-840b-61f6ee4206b4",
       "esquema": "storage",
       "tabela": "objects",
       "operacao": "DELETE",
       "registro_id": "7adc6694-7287-4e95-9a00-381673fbe50b",
       "dados_anteriores": {
         "bucket_id": "avaliacoes-adaptadas",
         "created_at": "2026-12-03T01:06:39.647867+00:00",
         "name": "10000000-0000-4000-a000-000000000001/2026/t1/b6-antigo-orfao.pdf",
         "tamanho_bytes": 45,
         "tipo_mime": "application/pdf"
       },
       "dados_novos": null,
       "usuario_id": "00000000-0000-4000-a000-000000000001",
       "criado_em": "2026-12-04T13:06:39.804927+00:00"
     }
     ```
4. **Rota 2 — Remoção em lote / `remove()` (`DELETE /storage/v1/object/avaliacoes-adaptadas` com `{"prefixes":["10000000-0000-4000-a000-000000000001/2026/t1/b6-recente-orfao.pdf"]}`):**
   - Resposta HTTP `200`; linha gravada no `audit_log`:
     ```json
     {
       "id": "25f51d91-fd91-410c-b6de-299607b06836",
       "esquema": "storage",
       "tabela": "objects",
       "operacao": "DELETE",
       "registro_id": "baf9c34e-e3ac-461d-a868-30b9ea0d8891",
       "dados_anteriores": {
         "bucket_id": "avaliacoes-adaptadas",
         "created_at": "2026-12-04T13:06:38.902485+00:00",
         "name": "10000000-0000-4000-a000-000000000001/2026/t1/b6-recente-orfao.pdf",
         "tamanho_bytes": 45,
         "tipo_mime": "application/pdf"
       },
       "dados_novos": null,
       "usuario_id": "00000000-0000-4000-a000-000000000001",
       "criado_em": "2026-12-04T13:06:40.177399+00:00"
     }
     ```
5. **`DELETE` direto por SQL em `storage.objects`:**
   - Comando `psql -U postgres -d postgres -c "delete from storage.objects where name = '...';"` recusado:
     `ERROR: Direct deletion from storage tables is not allowed. Use the Storage API instead.`
6. **Limpeza final do ambiente local:** executado `npx.cmd --yes supabase db reset` ao final e confirmado `0` objetos em `storage.objects` (`bucket_id = 'avaliacoes-adaptadas'`).

### 2.3. Tipos, TypeScript e Lint
- `npm.cmd run tipos:banco` (2 execuções seguidas): `IGUAL=True`, `SHA-256 = 653ea0b4ef78ac0e40d64a04a59fb44f599f92bf4250c7780d6961dd57176eaa`, `BOM=False`, `CRLF=False` (`25.385` bytes).
- `npx.cmd tsc --noEmit`: código `0`, zero erros.
- `npm.cmd run lint`: código `0`, zero erros e zero avisos.

---

## 3. Autoavaliação contra os critérios de aceite

| Critério de aceite (`docs/tarefas/B6.md` + Adendo 04/12) | Situação | Evidência |
|---|---|---|
| `npx.cmd --yes supabase db reset` aplica tudo do zero, sem erro | ✅ Atendido | 14 migrations + `seed.sql` aplicadas sem erros. |
| `npx.cmd --yes supabase test db`: os seis arquivos passam | ✅ Atendido | `Files=6, Tests=61, Result: PASS` (`01` a `05` intactos + `06` com 25 testes). |
| Função devolve exatamente os arquivos antigos sem linha do bucket certo, nada para não autorizados/inativos e `anon` não executa | ✅ Atendido | Provado em `06_arquivos_sem_registro.test.sql` e via chamada HTTP `/rest/v1/rpc/arquivos_sem_registro` nos 4 perfis. |
| Remover arquivo pela Storage API grava uma linha no `audit_log` com o usuário certo (nas duas rotas); `DELETE` por SQL continua bloqueado | ✅ Atendido | Provado nas rotas de 1 arquivo e em lote (`usuario_id = 00000000-0000-4000-a000-000000000001`), com `storage.protect_delete()` intacto. |
| Fluxos existentes preservados (enviar, abrir, excluir avaliação e estudante) | ✅ Atendido | Nenhuma tabela, coluna, policy ou privilégio existente foi alterado; testes `01` a `05` seguem passando. |
| `src/types/database.ts` regerado (UTF-8 sem BOM, LF) e estável; `tsc` e `lint` sem erro | ✅ Atendido | `IGUAL=True`, `BOM=False`, `CRLF=False`; `tsc --noEmit` e `npm run lint` com saída `0`. |
| Contrato na versão 1.3, sem frase desatualizada | ✅ Atendido | Seções 1, 4.2, 6.1, 6.2 e 6.3.1 atualizadas em `docs/contrato-dados.md`. |
| Nenhuma chave, token ou dado real em arquivo algum | ✅ Atendido | Nenhum token gravado no banco nem incluído neste relatório; apenas dados fictícios e escopo estrito de arquivos respeitado. |

---

## Ajuste de 04/12/2026

- Atualizada a **seção 7 (Tipos TypeScript)** de `docs/contrato-dados.md`: substituída a frase antiga que mencionava apenas as 17 tabelas para explicitar que `src/types/database.ts` traz as 17 tabelas em `Tables` e a função `arquivos_sem_registro` em `Functions`, acrescentando uma linha de exemplo de chamada tipada com `supabase.rpc('arquivos_sem_registro', { p_limite: 200 })`.
