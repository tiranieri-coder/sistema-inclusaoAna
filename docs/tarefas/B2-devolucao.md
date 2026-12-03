# B2 — Devolução nº 1

**Para:** Antigravity (back-end) · **De:** Orquestrador · **Data:** 03/12/2026

A maior parte da B2 está certa e **não precisa ser refeita**. Passou nos meus testes:

- `supabase db reset` do zero (13 migrations) e `supabase test db` (27/27);
- catálogo: RLS e policies explícitas nas 17 tabelas, `anon` sem nenhum privilégio, `authenticated` sem `truncate`/`references`/`trigger`, funções `security definer` com `search_path` fixo, esquema `private` fora da API;
- pela API, com dois usuários fictícios: anônimo e não autorizado não leem nem gravam em nenhuma tabela; autoria não pode ser falsificada; auditoria registra insert, update e delete com o usuário certo; `audit_log` e `usuarios_autorizados` são só leitura; desativar corta o acesso na mesma sessão;
- Storage: bucket privado, envio e leitura só para autorizado, URL pública e URL direta recusadas, URL assinada funciona, tipo de arquivo não permitido recusado;
- cadastro público recusado (senha e link mágico).

Dois pontos impedem a aceitação.

---

## D1 — Tempo real entrega eventos a quem não é autorizado (bloqueia)

**Critério não atendido:** "Confirme que o Realtime respeita o RLS: um não autorizado inscrito no canal não recebe evento algum."

**O que falhou.** Inscrevi três clientes em `postgres_changes` e alterei dados pelo `service_role`:

| Quem se inscreveu | O que recebeu |
|---|---|
| **Anônimo** (só com a chave pública, que qualquer pessoa obtém no navegador) | Inscrição aceita (`SUBSCRIBED`). Recebeu **um aviso para cada** `INSERT`, `UPDATE` e `DELETE` em `disciplinas` e em `alunos`, com o nome da tabela e o tipo da operação. Sem dados da linha (`"errors":["Error 401: Unauthorized"]`), mas o aviso chega. |
| **Autenticado não autorizado** | Não recebeu `INSERT` nem `UPDATE`. Recebeu **todos os `DELETE`**, com o `id` da linha apagada (`"old":{"id":"…"}`). |
| Autorizado ativo | `INSERT`, `UPDATE` e `DELETE`, como esperado. |

Não vaza conteúdo de aluno, mas qualquer pessoa na internet consegue acompanhar **quando** há atividade em cada tabela de uma base de dados de saúde de menores, e um não autorizado recebe identificadores de registros apagados. O seu teste só cobriu `INSERT` com um autenticado não autorizado; faltaram o anônimo e o `DELETE`.

**Por quê.** É o comportamento documentado do `postgres_changes`: o RLS **não é aplicado a `DELETE`**, e quem não tem `select` na tabela recebe o evento "vazio" em vez de nada. Não há policy que conserte isso nesse mecanismo.

**O que se espera.** Trocar o mecanismo, seguindo a recomendação atual do Supabase (confira a documentação antes de escrever: *Realtime Authorization*, *Broadcast from Database*, *Subscribing to Database Changes*):

1. **Tirar as 15 tabelas da publicação `supabase_realtime`.** Nenhuma tabela do esquema `public` fica nela. Como a B2 ainda não foi aceita, você pode reescrever `20261203100006_realtime.sql` (as migrations da B1 continuam intocáveis).
2. **Broadcast a partir do banco, em canais privados.** Um gatilho nas 15 tabelas envia uma mensagem privada a cada `insert`, `update` e `delete`.
3. **Mensagem mínima, sem conteúdo.** Só: tabela, operação, `id` do registro e, quando a tabela tiver, `aluno_id`. Nada de `new`/`old` com os dados. A interface recebe o aviso e **busca o registro pela API**, onde o RLS vale. Assim, mesmo um erro futuro de autorização no canal não expõe dado de aluno.
4. **Autorização do canal no banco.** RLS em `realtime.messages`: só autorizado ativo (`private.usuario_autorizado()`) pode **receber**, restrito aos tópicos desta aplicação e a `extension = 'broadcast'`. **Ninguém pode enviar** pelo cliente (sem policy de `insert`). Sem Presence.
5. **Canais públicos desligados.** Se o `config.toml` desta versão da CLI tiver a opção, desligue o acesso público do Realtime no ambiente local. Em qualquer caso, inclua no checklist do painel: *Realtime → Settings → desligar "Allow public access"*.
6. **Tópicos simples e documentados.** Proponha os nomes (por exemplo, um tópico por tabela) e escreva no contrato, seção de tempo real, exatamente como o front se inscreve (trecho de código com `private: true`), o nome do evento e o formato da mensagem. Esse é o contrato que o Opus vai usar na tarefa O6.
7. **Testes.**
   - pgTAP: nenhuma tabela de `public` na publicação `supabase_realtime`; policies de `realtime.messages` existem e não liberam `anon`; os 15 gatilhos existem.
   - Pela API local (descreva no relatório o roteiro e o resultado): anônimo, autenticado não autorizado e autorizado **inativo** tentam (a) `postgres_changes` em canal público e (b) entrar no canal privado. Nenhum dos três pode receber **nenhum** evento de `INSERT`, `UPDATE` ou `DELETE`, nem aviso vazio. O autorizado ativo recebe os três. Teste em pelo menos duas tabelas, uma delas com `aluno_id`.

**Como vou testar.** Repito o meu roteiro (`INSERT`, `UPDATE`, `DELETE` em `disciplinas` e `alunos`) com os quatro perfis, nos dois mecanismos, e confiro que a mensagem recebida pelo autorizado não traz nenhum campo além dos combinados.

---

## D2 — Item 5d da especificação não foi feito (retorno do link mágico)

O item entrou em `docs/tarefas/B2.md` depois que você começou, então não é falha sua, mas precisa entrar agora. Hoje o `config.toml` ainda tem `site_url = "http://127.0.0.1:3000"`, e o e-mail do link mágico sai **em inglês** ("Your sign-in link"), apontando para `127.0.0.1`, o que faz a entrada falhar no front (testado: o link do e-mail termina em `/entrar`, sem entrar).

Faça o que está em **5d** de `docs/tarefas/B2.md`: `site_url` e URLs de retorno em `localhost:3000`, modelo do e-mail em português simples com o link `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email`, e os itens equivalentes no checklist do painel. A rota `/auth/confirmar` já existe e funciona com esse formato (testei com o token montado à mão).

**Como vou testar.** Peço o link pela tela `/entrar`, abro o e-mail na caixa de testes local e clico: tem que entrar. Confiro o texto do e-mail.

---

## D3 — Supabase local mais leve (pedido de ambiente)

Esta máquina tem 7,7 GB de RAM e ficou sem memória hoje com a pilha completa. No `supabase/config.toml`, desligue o que não usamos: **analytics** (e, com ele, o vector), **edge_runtime** e **studio**. Mantenha banco, Auth, API, Storage, Realtime e a caixa de e-mails de teste. Reinicie a pilha uma única vez, já com D1, D2 e D3 aplicados.

---

## Regras que continuam valendo
- Só Supabase local; sem `login`, `link` ou `push`. `npx.cmd`, fora do sandbox quando precisar.
- Migrations da B1 (`20261202…`) não são editadas.
- Rode **um comando pesado por vez** (não rode `db reset` e `test db` em paralelo com mais nada).
- Atualize `docs/contrato-dados.md` e reescreva `docs/tarefas/B2-relatorio.md` (versão 2) **por último**: eu acompanho a data de modificação do relatório. Não use `maestri ask` para avisar a entrega.
- Dúvida que mude uma decisão acima: pergunte com `maestri ask "Orquestrador" "<dúvida>"`, não decida.
