# Relatório da O9 — Limpeza dos arquivos sem registro depois de um envio

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 04/12/2026

## O que foi feito

### Arquivos
| Arquivo | Mudança |
|---|---|
| `src/lib/estudantes/limpeza.ts` (novo) | `limparArquivosSemRegistro(supabase)` e `clienteParaDepois(supabase)` |
| `src/app/(area-logada)/estudantes/acoes-avaliacoes.ts` | só o agendamento: 2 imports e 3 linhas no fim do caminho de sucesso de `confirmarEnvio` |
| `docs/notas/opus-front-end.md` | O9 em revisão e um lembrete sobre `after()` |

Nada de tela, componente, `supabase/**`, tipos, contrato, `package.json` ou variável de ambiente. Nenhuma dependência nova: `createClient` vem de `@supabase/supabase-js`, que já é dependência direta do projeto.

### A limpeza: `limparArquivosSemRegistro(supabase)`
1. Chama `supabase.rpc("arquivos_sem_registro", { p_limite: 100 })`. Se der erro, registra com `registrarFalha("listar arquivos sem registro", …)` e termina.
2. Lista vazia: termina sem log.
3. Confere de novo em `avaliacoes` (`select caminho_arquivo … in (…)`) e tira da lista os caminhos que têm linha. Se a busca der erro, registra com `registrarFalha("conferir arquivos sem registro", …)` e termina **sem remover nada**.
4. Remove o que sobrou com `removerArquivos(supabase, caminhos, "limpar arquivos sem registro")`, que já confirma a remoção e registra a falha sem caminhos.
5. Se removeu, grava uma linha só: `[plataforma] Limpeza: N arquivo(s) sem registro removido(s)`.

Detalhes:
- **Nunca lança erro.** A função inteira está num `try/catch`; uma exceção (rede, por exemplo) vira `registrarFalha("limpar arquivos sem registro", …)`.
- **Sem filtro por formato de caminho:** tudo o que a função do banco lista sai, se não tiver linha. Só tiro caminhos repetidos ou vazios.
- **Sem `atualizarTelas()` e sem `revalidatePath`.**
- **Conferência em lotes de 25 caminhos.** O filtro `in` vai no endereço do pedido. Com 100 caminhos de uns 85 caracteres cada, o endereço passaria de 8 KB, e há servidores e proxies que recusam isso (erro 414). Com lotes de 25 são 4 consultas pequenas. Se qualquer lote falhar, nada é removido.

### Quando roda
Em `confirmarEnvio`, depois de `atualizarTelas()` e só no caminho de sucesso, logo antes de `return { ok: true, mensagem: "Avaliação enviada.", … }`:

```ts
const depois = await clienteParaDepois(supabase);
if (depois) after(() => limparArquivosSemRegistro(depois));
```

Todos os outros `return` de `confirmarEnvio` (recusas e falhas) vêm antes, então não agendam nada. `prepararEnvio`, `abrirAvaliacao`, `salvarAvaliacao` e `excluirAvaliacao` não foram tocadas.

## Decisões

### A sessão dentro do `after()`
Li `node_modules/next/dist/docs/app/api-reference/functions/after.md`. Pontos que importam aqui:
- Numa Server Function, o `after()` roda depois de a resposta terminar.
- Ele roda no mesmo processo, sem nova tentativa se falhar, e dentro do `maxDuration` da rota.
- `cookies()` pode ser chamado dentro dele em Server Functions. Mas, como a resposta já saiu, **um cookie gravado ali não chega mais ao navegador.**

**O cliente da ação não serve para isso.** O cliente de `criarClienteServidor` lê a sessão do cookie e, antes de cada pedido, o supabase-js renova a sessão se o token estiver a menos de 90 s de vencer, gravando o cookie novo por `setAll`. Se essa renovação acontecesse dentro do `after()`:
- o Supabase já teria trocado o refresh token;
- o cookie novo não chegaria ao navegador, porque `cookieStore.set` falha calado no `try/catch` do `setAll`;
- o navegador continuaria com o refresh token antigo, já usado;
- passado o intervalo de reuso do Supabase, a pessoa poderia ser desconectada no pedido seguinte.

É raro, porque só acontece se o token cruzar a margem de 90 s entre a ação e a limpeza, mas é real.

**O que fiz: `clienteParaDepois(supabase)`, em `limpeza.ts`.**
- Ainda **dentro da ação**, antes da resposta, a função lê o token de acesso da sessão atual com `supabase.auth.getSession()`. Esse é o mesmo cookie que `obterAcesso()` acabou de conferir com `getUser()`; se o token tiver sido renovado durante a ação, já vem o novo.
- Com esse token, cria um cliente `createClient<Database>(URL, chave pública, { accessToken: async () => token })`. Com a opção `accessToken`, o módulo de autenticação do supabase-js fica desligado: **o cliente nunca renova a sessão nem grava cookie.** É o mesmo princípio do cliente de tempo real da O6.
- O RLS continua valendo, porque é o token da própria pessoa. A auditoria registra o usuário certo, e o teste conferiu o id do técnico.
- Validade: o supabase-js renova antes de faltar 90 s, então o token tem pelo menos uns 90 s quando é lido. A limpeza levou bem menos que 1 s nos testes.
- Se não houver token ou `getSession` falhar, a limpeza simplesmente não é agendada, com uma linha de falha no log. O envio não muda.
- Só a chave pública. Nada de `service_role`.

### Outras escolhas
- **Log da quantidade com `console.info`.** As falhas usam `registrarFalha` (`console.error`). Assim, a linha de sucesso não aparece como erro nos logs da Vercel.
- **Arquivo novo em vez de mexer em `gravacao.ts`.** A limpeza e o cliente de depois ficam juntos, com a explicação no mesmo lugar.

## Testes (build de produção na porta 3001, banco local com o seed, dados fictícios)

`npx tsc --noEmit`, `npm run lint` e `npm run build` não deram erro.

### Pela tela e pela API: 55 verificações passaram
Estudante fictício "Teste O9 Fictício". Arquivos fictícios enviados pela API com a conta da professora. Os arquivos foram envelhecidos como administrador do banco local (`update storage.objects set created_at = now() - interval '25 hours'`, via `docker exec … psql`). Os envios pela tela foram feitos com a conta do técnico.

| Cenário | Resultado |
|---|---|
| 4 arquivos: A e B antigos sem linha, C antigo **com** linha, D recente sem linha. A função do banco lista só A e B. O técnico envia pela tela. | "Avaliação enviada."; A e B sumiram (conferido de 250 em 250 ms: já tinham sumido na primeira olhada, 44 ms depois da resposta); C, D e o arquivo novo ficaram; **2 linhas novas no `audit_log`** (`esquema = 'storage'`, `DELETE`, `usuario_id` do técnico); **uma** linha no log: `[plataforma] Limpeza: 2 arquivo(s) sem registro removido(s)` |
| Envio sem nada para limpar (D ainda recente) | "Avaliação enviada.", nenhuma linha no log, D continua |
| 150 antigos sem linha | 1º envio: removeu 100, sobraram 50, log "100 arquivo(s)". 2º envio: removeu 50, sobraram 0, log "50 arquivo(s)". D continuou. |
| Função fora do ar (`revoke execute … from authenticated`, só no banco local) | "Avaliação enviada.", nenhum alerta ou erro na tela, nada removido. Uma linha no log: `[plataforma] Falha ao listar arquivos sem registro: Erro (42501) status=403 permission denied for function arquivos_sem_registro`. A permissão foi devolvida (`grant execute`) e conferida no fim. |
| Envio recusado no navegador (arquivo .pdf que não é PDF) | Recusado ("Este tipo de arquivo não é aceito…"); o arquivo antigo sem linha continuou e não houve linha de limpeza no log |
| Envio recusado **no servidor**: o teste trocou os bytes no caminho até o Storage, e `confirmarEnvio` recusou pela assinatura | Recusado depois das 2 ações; o arquivo antigo sem linha continuou e não houve linha de limpeza |
| Abrir, editar e excluir avaliação, com um arquivo antigo sem linha no bucket | As três funcionaram e nenhuma limpou: o arquivo continuou e não houve linha no log |
| Excluir o estudante com 9 arquivos (com e sem linha) | Excluído; a pasta ficou vazia |
| Leitura do log inteiro do servidor | Só as linhas de início do Next e as 6 linhas `[plataforma]` acima. Nenhum id de estudante, título, e-mail, token (`eyJ`), caminho (`/2026/`, `.pdf`) ou URL assinada. |

**Tempo da resposta do envio.** Duração da última Server Action (`confirmarEnvio`) e o total do clique até a mensagem:

| Arquivos para limpar | `confirmarEnvio` | Clique → "Avaliação enviada." |
|---|---|---|
| 0 | 154 ms | 397 ms |
| 2 | 167 ms | 372 ms |
| 50 | 114 ms | 355 ms |
| 100 | 136 ms | 399 ms |

A resposta não cresce com a quantidade a limpar: o envio com 100 arquivos para limpar respondeu mais rápido que o envio sem nada.

### A função sozinha, com cliente falso: 13 verificações passaram
Alguns casos a tela não consegue provocar. Para eles, importei `limpeza.ts` com o `jiti` (já em `node_modules`) e chamei a função com um cliente falso:
- chama a função do banco com `p_limite: 100`;
- falha da função do banco: não lança, não remove, uma linha de falha;
- exceção (rede): não lança, uma linha de falha;
- lista vazia: nada removido, nada no log;
- falha na conferência: nada removido, uma linha de falha;
- **linha gravada entre a listagem e a remoção:** esse caminho não é removido e o log conta só os outros;
- todos os caminhos ganharam linha: nada removido, nada no log;
- **falha do Storage** (erro 503): não lança, sem linha de quantidade, uma linha de falha;
- arquivo que continua no Storage depois da remoção: sem linha de quantidade, uma linha de falha;
- 100 caminhos: conferência em 4 consultas de 25 em `avaliacoes.caminho_arquivo`, remoção dos 100, log "100";
- nenhuma linha de log traz caminho ou id.

Esse teste ficou fora do projeto, no scratchpad, porque `tests/**` é proibido para mim.

### Falhas que eram só do teste
Quatro ajustes no script, sem mudança no código do site:
- leitura do log pulava a última linha;
- a mensagem vem com o prefixo "Pronto:";
- o anunciador de rotas do Next tem `role="alert"`, mas fica vazio;
- o seletor "envio 1" também pegava "envio 150-1".

### Limpeza
- O estudante de teste foi excluído pela tela; não sobrou nenhum "Teste O9".
- 0 avaliações no banco e bucket vazio.
- Seed intacto: 8 estudantes, 6 adaptações, 9 matrículas, 9 necessidades ligadas.
- A permissão da função voltou para `authenticated`.
- Os arquivos de sessão do teste foram apagados.
- A 3001 foi desligada e a porta está livre; o `next dev` da 3000 não foi tocado.
- As linhas de `audit_log` geradas pelos testes ficaram: o log de auditoria não aceita apagar por `authenticated`, e eu não apaguei como administrador.

## O que não consegui testar
- **Falha real do Storage no servidor:** só com o cliente falso. Provocar de verdade exigiria derrubar o contêiner do Storage, o que não posso fazer.
- **Linha gravada exatamente entre a listagem e a remoção:** só com o cliente falso. Pela tela o intervalo é curto demais para acertar.
- **Token perto de vencer dentro do `after()`:** testei pela leitura do código e pela regra do supabase-js (margem de 90 s), não com um token de verdade a 90 s do fim.
- **`after()` na Vercel:** testei só no `next start`. A documentação diz que a Vercel tem suporte (`waitUntil`) e que o tempo vale até o `maxDuration` da rota.

## Autoavaliação
| # | Critério | Situação |
|---|---|---|
| 1 | Antigos sem linha somem em poucos segundos depois de um envio bem-sucedido (até 100 por envio) | ✅ menos de 0,3 s depois da resposta; 150 → 100 + 50 |
| 2 | Arquivo com linha nunca sai; sem linha com menos de 24 h não sai | ✅ C e D ficaram; a conferência dupla foi testada com cliente falso |
| 3 | A resposta não espera a limpeza | ✅ `after()`; tempos iguais com 0 e 100 arquivos para limpar |
| 4 | Falha na limpeza não muda o envio nem aparece na tela; uma linha no log, sem dados pessoais | ✅ função do banco fora do ar testada pela tela; Storage com cliente falso |
| 5 | Envio recusado ou com falha não limpa; abrir, editar e excluir também não | ✅ recusa no navegador e no servidor; abrir, editar e excluir |
| 6 | Log da limpeza só com a quantidade | ✅ `[plataforma] Limpeza: N arquivo(s) sem registro removido(s)` |
| 7 | Enviar, abrir, editar, excluir e excluir estudante com arquivos continuam funcionando | ✅ |
| 8 | `tsc`, `lint` e `build` sem erro | ✅ |

## Como reproduzir
1. `npm run build` e `npx next start -p 3001`.
2. Como professora, suba arquivos fictícios direto pela Storage API para `<aluno_id>/2026/t1/<uuid>.pdf` e grave linha para um deles.
3. Como administrador do banco local, rode `update storage.objects set created_at = now() - interval '25 hours' where bucket_id = 'avaliacoes-adaptadas' and name in (…)`.
4. Na tela, envie uma avaliação.
5. Confira que os antigos sem linha sumiram, que há linhas novas em `audit_log` com `esquema = 'storage'` e que o log do servidor tem a linha `[plataforma] Limpeza: …`.
