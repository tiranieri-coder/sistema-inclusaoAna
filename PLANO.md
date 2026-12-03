# PLANO — Plataforma de Inclusão (AEE · Colégio Ranieri)

> Mantido pelo **Orquestrador**. Atualizado a cada entrega.
> Legenda: ⏳ pendente · 🔨 em andamento · ✅ aceita · 🔁 devolvida · ⛔ bloqueada (depende do usuário)

**Fase atual:** 1 — Fundação
**Tarefas aceitas:** 11 de 24 (46%)
**Último deploy:** nenhum ainda (prévia local em http://localhost:3000)
**Última atualização:** 03/12/2026

---

## 1. Como trabalhamos

- O Orquestrador **não escreve código de produção**: planeja, delega, revisa, testa e registra.
- O **contrato de dados** (tabelas, colunas, tipos TypeScript) é definido pelo back-end primeiro. O front só consome o que já foi aceito.
- **Commits são feitos só pelo Orquestrador**, depois de aceitar a entrega. Os agentes não fazem `git commit` nem `git push`.
- Nada de dados reais em seeds, prints, testes ou prévia: **apenas dados fictícios**.
- Mudança destrutiva no banco (drop de tabela/coluna, reset) só com confirmação do usuário.

### Quem edita o quê (para não haver dois agentes no mesmo arquivo)

| Agente | Pastas/arquivos sob sua responsabilidade |
|---|---|
| **Antigravity** (back-end) | `supabase/migrations/**`, `supabase/config.toml`, `supabase/tests/**`, `src/types/database.ts` (gerado), `docs/contrato-dados.md` |
| **Antigravity #2** (operacional) | arquivos de configuração da raiz (`package.json`, `tsconfig.json`, `next.config.*`, `.gitignore`, `.env.example`), `supabase/seed.sql`, `tests/**`, `e2e/**`, `README.md`, `docs/checklist-deploy.md` |
| **Opus – Front-end** | `src/app/**`, `src/components/**`, `src/lib/**`, `src/hooks/**`, `tailwind`/estilos globais |
| **Orquestrador** | `PLANO.md`, `previa/**`, notas do Maestri, commits e deploy |

### Estrutura do repositório

```
/                      projeto Next.js (App Router, TypeScript, Tailwind)
├─ src/app/            rotas e telas
├─ src/components/     componentes de interface
├─ src/lib/supabase/   clientes Supabase (navegador e servidor)
├─ src/types/          database.ts (tipos gerados do Supabase)
├─ supabase/           migrations versionadas, seed fictício, testes de RLS
├─ tests/              testes unitários
├─ e2e/                testes ponta a ponta (Playwright)
├─ docs/               contrato de dados, checklist de deploy
└─ previa/             mini página de prévia do Maestri
```

---

## 2. Fases e tarefas

### Fase 0 — Planejamento (Orquestrador)

| ID | Tarefa | Estado |
|---|---|---|
| F0-1 | Escrever este `PLANO.md` | ✅ |
| F0-2 | Criar as notas no Maestri ao lado de cada terminal | ✅ |
| F0-3 | Criar a mini página de prévia no canvas | ✅ |

### Fase 1 — Fundação

| ID | Responsável | Tarefa | Critérios de aceite | Estado |
|---|---|---|---|---|
| A2-1 | Antigravity #2 | Criar o projeto Next.js na raiz, com a estrutura combinada | `npm run build` e `npm run lint` sem erros; estrutura de pastas igual à da seção 1; `.env.local` no `.gitignore`; `.env.example` sem segredos; nada fora do escopo | ✅ |
| B1 | Antigravity | Modelagem e migrations (PAEE/PEI só com colunas básicas; campos do modelo entram na B1b): `alunos`, `deficiencias`, `aluno_deficiencias`, `adaptacoes`, `paee`, `pei`, `estudos_caso`, `avaliacoes`, `competencias`, `avaliacao_competencias`, `relatorios`, `usuarios_autorizados`, `audit_log` | Migrations versionadas aplicam do zero sem erro; chaves, índices e restrições coerentes; `docs/contrato-dados.md` descreve cada tabela | ✅ |
| B2 | Antigravity | Segurança: RLS em todas as tabelas (só quem está em `usuarios_autorizados`), gatilhos de auditoria, bucket privado com URL assinada, Realtime nas tabelas certas | Usuário anônimo e usuário autenticado **não autorizado** não leem nem gravam nada (tabelas e Storage); autorizado lê e grava; toda alteração gera linha em `audit_log`; advisors do Supabase sem alerta crítico | ✅ |
| B3 | Antigravity | Gerar `src/types/database.ts` e fechar o contrato | Tipos batem com o banco (regerar não muda o arquivo); `tsc` sem erros. Especificação em `docs/tarefas/B3.md` | ✅ |
| A2-2 | Orquestrador (pelos conectores) | Ligar o repositório à Vercel e configurar variáveis de ambiente | Projeto na organização do Colégio Ranieri; só `NEXT_PUBLIC_SUPABASE_URL` e a chave pública; **nenhuma** `service_role`; deploy de preview abre | 🔨 site publicado e testado em `https://sistema-inclusao-ana.vercel.app` (03/12/2026). **Falta para aceitar:** a integração Supabase–Vercel instalada pelo usuário gravou chaves secretas nas variáveis de produção (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`, `POSTGRES_PASSWORD`, `POSTGRES_URL*`). O código não usa nenhuma delas; aguarda o usuário decidir a remoção |
| A2-3 | Antigravity #2 | `supabase/seed.sql` com dados fictícios | Nomes claramente inventados; cobre todas as tabelas, menos `avaliacoes` (cada linha exige um arquivo enviado pela tela); usuários fictícios **sem senha** (entram só por link mágico local); trava que impede rodar em banco que já tenha dados; roda sem erro depois das migrations. Especificação em `docs/tarefas/A2-3.md` | ✅ |

### Fase 2 — Interface principal (Opus – Front-end)

| ID | Tarefa | Critérios de aceite | Estado |
|---|---|---|---|
| O1 | Layout base com a identidade visual + tela de login (e-mail/senha e link mágico, sem cadastro público) | Cores conforme seção 3; contraste AA; rotas protegidas redirecionam para o login | ✅ |
| O2 | Lista de estudantes com busca e filtros (ano/turma, necessidade) | Busca por nome (ignora acentos); filtros combináveis e guardados no endereço da página; estados vazio, sem resultado e de erro; ficha mínima para o link não cair no vazio. Especificação em `docs/tarefas/O2.md` | ✅ |
| O3 | Ficha do estudante: abas **Dados** e **Adaptações** | Criar, editar e excluir (com confirmação); mais de uma necessidade por estudante. Especificação em `docs/tarefas/O3.md` | ✅ |
| O4 | Abas **PAEE**, **PEI** e **Estudos de caso** | Um PAEE e um PEI por estudante e por ano; estudos de caso datados e com autor | ⏳ |
| O5 | Aba **Avaliações**: upload de PDF/imagem por disciplina, ano e trimestre | Arquivo vai para o bucket privado; abre por URL assinada; histórico por matéria e ano. Especificação em `docs/tarefas/O5.md` | 🔨 |
| O6 | Atualização em tempo real em todas as abas | Registro inserido por outro meio aparece sem recarregar a página | ⏳ |

Validação de toda entrega de front: build sem erros, console limpo, 375 / 768 / 1280 px, contraste AA, tempo real comprovado.

### Fase 3 — Competências e relatórios

| ID | Responsável | Tarefa | Critérios de aceite | Estado |
|---|---|---|---|---|
| B4 | Antigravity | Funções/consultas que consolidam os dados trimestrais e anuais | Resultado confere com os dados do seed; respeita RLS | ⏳ |
| O7 | Opus | Aba **Competências**: cadastro por ano/disciplina e nível alcançado por estudante | Escala de níveis definida pela Ana Karla; tempo real | ⏳ |
| O8 | Opus | Aba **Relatórios**: trimestral e anual, com exportação em PDF | PDF legível impresso em A4; conteúdo confere com o banco | ⏳ |

### Fase 4 — Qualidade e publicação

| ID | Responsável | Tarefa | Critérios de aceite | Estado |
|---|---|---|---|---|
| A2-4 | Antigravity #2 | Testes unitários a partir da especificação do Orquestrador | Todos passam; cobrem exatamente os casos especificados | ⏳ |
| A2-5 | Antigravity #2 | Testes e2e com Playwright | Fluxos principais passam com dados fictícios | ⏳ |
| A2-6 | Antigravity #2 | `README.md` e `docs/checklist-deploy.md` | Um novo técnico consegue rodar o projeto só com o README | ⏳ |
| B5 | Antigravity | Revisão de segurança (advisors, RLS com usuário não autorizado, Storage) | Sem alerta crítico; relatório com evidências | ⏳ |
| Q1 | Orquestrador | Teste ponta a ponta | Roteiro completo sem falhas | ⏳ |
| Q2 | Orquestrador | Deploy de produção na Vercel | Produção no ar, login funcionando, sem segredo exposto | ⏳ |

---

## 3. Identidade visual

| Cor | Uso |
|---|---|
| **Branco** | fundo principal |
| **Azul** | cor primária: cabeçalho, botões principais, links |
| **Amarelo** | destaques e avisos (pendências, "relatório a gerar") |
| **Vermelho** | alertas e ações destrutivas, com moderação |

Contraste mínimo WCAG AA. Atenção: texto branco sobre amarelo e amarelo sobre branco **não** passam em AA; amarelo entra como fundo com texto escuro.

---

## 4. Pendências com o usuário

| # | Assunto | Bloqueia | Estado |
|---|---|---|---|
| P1 | Escala de níveis das competências | O7 | 🔨 usuário vai confirmar com a Ana Karla. Decisão: escala **configurável** (catálogo de níveis editável), então não bloqueia o banco |
| P2 | Formato do PAEE e do PEI (campos) | B1b, O4 | ⛔ decisão: **seguir o modelo da Ana Karla**. Falta receber os modelos em branco (sem dados de aluno) em `docs/modelos/` |
| P3 | Anos/turmas e disciplinas atendidos | O2 | ✅ Educação Infantil, Fundamental I, Fundamental II e Ensino Médio. Falta: nomes das turmas da Educação Infantil e lista de disciplinas (catálogos editáveis) |
| P4 | Projeto real do Supabase | Q2 | 🔨 Projeto **"Inclusão AEE - Ana Karla (São Paulo)"**, referência `syqwqepvujwlpvovjugt`, região `sa-east-1`, plano gratuito. Com o "pode" do usuário (03/12/2026), as 13 migrations aceitas foram aplicadas e conferidas. **Conferência de 03/12/2026 depois de o usuário avisar que configurou o painel:** pela API pública o cadastro público continua ligado (`disable_signup: false`) e os canais públicos do Realtime continuam aceitando visitante anônimo; os outros itens não dão para conferir de fora. **Falta o usuário fazer no painel** (o Orquestrador não tem ferramenta para isso): desligar o cadastro público, política de senha, endereços de retorno, modelo do e-mail e desligar "Allow public access" do Realtime (lista em `docs/tarefas/B2-relatorio.md`, seção 3.3). Sem usuários e sem dados de estudante. O projeto antigo (`blqbsevsccnohaxduqki`, EUA, vazio) fica para o usuário apagar |
| P5 | GitHub e Vercel | A2-2, Q2 | 🔨 GitHub ✅ (código em `github.com/tiranieri-coder/sistema-inclusaoAna`, ramo `main`). Vercel: usuário ligou a Vercel ao GitHub em 03/12/2026; projeto `sistema-inclusao-ana` no time "Colégio Ranieri", ramo de produção `main`. **Atenção: a partir de agora todo envio ao `main` publica sozinho em produção.** Pendente: chaves secretas criadas pela integração (ver A2-2); região das funções mudada para `gru1` (São Paulo) em 03/12/2026, a pedido do usuário |
| P6 | Ambiente limpo para testar migrations | validação de B1/B2, B3 | ✅ Docker Desktop instalado e rodando (03/12/2026); validação em Supabase local |
| P7 | Formato dos relatórios trimestral e anual | B4, O8 | ⏳ (só na Fase 3) |
| P8 | Cadastro do estudante: além de nome, ano/série, turma e necessidades, precisa de data de nascimento, número de matrícula (RA), responsáveis ou CID? (hoje **não** há, por minimização de dados) | O3 | ⏳ perguntar à Ana Karla junto com os modelos do PAEE/PEI |
| P9 | Estudo de caso: texto livre com data e autor atende, ou há um formulário próprio? | O4 | ⏳ |
| P10 | Avaliações: bastam PDF, JPG, PNG e WebP? Fotos de celular em HEIC? Tamanho máximo por arquivo? | B2, O5 | ⏳ (B2 propõe um limite) |
| P11 | Git local | commits, A2-2 | ✅ Autorizado pelo usuário em 03/12/2026. Repositório local criado (ramo `main`), identidade só deste repositório ("TI Colégio Ranieri" + e-mail da TI). Um commit por entrega **aceita**; nada em revisão entra. Sem `push` (não há repositório remoto ainda) |
| P12 | Contas reais | Q2 | 🔨 Lista recebida em 03/12/2026: 1 professora e 4 pessoas da TI (os endereços ficam fora do repositório). As contas só são criadas na publicação, com confirmação do usuário. Para testes no ambiente publicado o usuário sugeriu contas de teste no domínio do colégio; no ambiente local continuam os fictícios `@exemplo.test` |
| P13 | Envio de e-mail em produção (SMTP do colégio) | link mágico em produção, Q2 | ⏳ O e-mail embutido do Supabase é só para teste (poucos envios por hora). Sem SMTP próprio, a entrada em produção fica só por e-mail e senha |
| P14 | Plano gratuito do Supabase | Q2 | ⏳ No plano gratuito o projeto é pausado depois de cerca de uma semana sem uso e não há cópia de segurança automática. Decidir antes de entrar dado real: plano pago ou rotina própria de cópia |
| P15 | Endereço do site (padrão da Vercel ou subdomínio do colégio) | A2-2, Q2 | ✅ Usuário escolheu o endereço padrão (03/12/2026): `https://sistema-inclusao-ana.vercel.app`. No painel do Supabase: *Site URL* = esse endereço; *Redirect URLs* = `https://sistema-inclusao-ana.vercel.app/**` |

---

## 5. Registro de entregas

| Data | ID | Resultado | Observações |
|---|---|---|---|
| 02/12/2026 | F0-1 | ✅ aceito | Plano criado |
| 02/12/2026 | A2-1 | 🔨 em andamento | 1ª tentativa parou no passo 1: PowerShell bloqueia `npx.ps1`. Decisão: usar `npx.cmd`/`npm.cmd`, sem mexer na política de execução |
| 02/12/2026 | B1 | 🔨 em andamento | Especificação em `docs/tarefas/B1.md` |
| 02/12/2026 | F0-2 | ✅ aceito | 4 notas no canvas (uma ao lado de cada terminal). Fonte das notas dos agentes em `docs/notas/`; enquanto o Orquestrador não for Maestro, cada agente grava a própria nota |
| 02/12/2026 | F0-3 | ✅ aceito | Portal "Prévia" aberto em `previa/index.html`; painel de status conferido |
| 02/12/2026 | A2-1, B1 | ⏸ pausadas | Disco C: chegou a 100% durante o `create-next-app`. Agentes orientados a parar sem apagar nada. `base-tmp` ficou incompleta e o relatório da A2-1 ficou vazio; as 4 migrations já gravadas da B1 estão íntegras |
| 03/12/2026 | A2-1, B1 | 🔨 retomadas | Disco com 90 GB livres e Docker instalado. Instruções de retomada acrescentadas em `docs/tarefas/A2-1.md` e `B1.md`; a B1 agora se autovalida com `supabase db reset` local antes de entregar |
| 03/12/2026 | A2-1 | ✅ aceito | Testado pelo Orquestrador: `npm ci`, `npm run lint` e `npm run build` do zero sem erros; página abre em `localhost:3000` com console limpo; estrutura de pastas, `.env.example` e `.gitignore` conferidos; nenhum segredo; nada fora do escopo. Observações (não impedem): o modelo do Next 16.5 traz ESLint 10, que gera avisos de dependência no `npm ci`; o build baixa fontes do Google (precisa de rede); falta ignorar `.playwright-mcp/` no `.gitignore` |
| 03/12/2026 | B1 | ✅ aceito | Testado pelo Orquestrador em Supabase local: `supabase db reset` do zero sem erro (7 migrations, 17 tabelas); RLS em 17/17; 52 chaves estrangeiras, todas com índice; 44/44 testes próprios (histórico entre anos, dados inválidos recusados, exclusão sem órfãos, `anon` e `authenticated` sem ler nem gravar); pela API, anônimo recebe lista vazia e cadastro público é recusado; advisors sem alertas; contrato × banco: 165 colunas, 0 divergências. Observações levadas para a B2: privilégios padrão (`TRUNCATE` etc.) de `anon`/`authenticated`, autoria preenchida pelo banco, falta `supabase/.gitignore`, limite inferior do ano letivo (2020) passa a 2000 |
| 03/12/2026 | B2 | 🔨 despachada | Especificação em `docs/tarefas/B2.md`. Decisões do Orquestrador: pela API, autorizado só **lê** `usuarios_autorizados` e `audit_log`; quem administra usuários é a TI, pelo painel |
| 03/12/2026 | O1 | 🔨 em andamento | Especificação em `docs/tarefas/O1.md`. Começa em paralelo com a B2 (arquivos diferentes); a tela de "acesso não liberado" só é validada depois da B2 |
| 03/12/2026 | O1 | ✅ aceito | Testado pelo Orquestrador: `npm run lint` e `npm run build` sem erros; nenhuma chave secreta no código nem no pacote gerado; no navegador (375, 768 e 1280 px), com dois usuários fictícios no Supabase local: rotas protegidas levam para `/entrar`, senha errada mostra mensagem simples, não autorizado vê só "Seu acesso ainda não foi liberado", autorizado vê o cabeçalho com o nome e a lista vazia, "Sair" funciona, sem rolagem horizontal, console limpo, navegação por teclado com foco visível, alvos de 44 px; contraste recalculado dos 16 pares de cores, todos em AA; pedido de link para e-mail inexistente não cria usuário nem envia e-mail; link inválido volta para `/entrar` com aviso. Pendente (depende do item 5d da B2, não do front): o e-mail do link mágico ainda sai em inglês e aponta para `127.0.0.1`; a rota `/auth/confirmar` funciona com o token. Observações: o relatório ficou com o marcador `RESULTADO_TESTES` sem preencher; `emailRedirectTo` usa o cabeçalho `Host` (trocar por endereço configurado na A2-2) |
| 03/12/2026 | ambiente | ⚠️ | A máquina (7,7 GB de RAM) ficou sem memória com Supabase local + 3 agentes + Next.js; o Claude Code encerrou o vigia de relatórios e o processo do servidor de desenvolvimento. Vigia religado a pedido do usuário. Daqui em diante: um trabalho pesado por vez e Supabase local sem os serviços que não usamos |
| 03/12/2026 | B2 | 🔁 devolvido (nº 1) | Testado pelo Orquestrador em Supabase local: `db reset` do zero (13 migrations) e `supabase test db` (27/27) passam; catálogo correto (RLS e policies nas 17 tabelas, `anon` sem privilégios, funções com `search_path` fixo); roteiro pela API com usuários fictícios: 36 verificações passam, **2 falham**. Motivo da devolução: pelo tempo real (`postgres_changes`), o **anônimo** recebe aviso de cada `INSERT`/`UPDATE`/`DELETE` (tabela e operação, sem dados) e o **autenticado não autorizado** recebe todos os `DELETE` com o `id` apagado. Correção pedida: tirar as tabelas da publicação e usar avisos por canal privado com autorização no banco, mensagem mínima (tabela, operação, id), canais públicos desligados e testes cobrindo anônimo, não autorizado, inativo e `DELETE`. Também falta o item 5d (retorno do link mágico e e-mail em português) e foi pedido o Supabase local enxuto. Detalhes em `docs/tarefas/B2-devolucao.md` |
| 03/12/2026 | git | ✅ | A pedido do usuário: repositório local criado e 4 commits feitos (plano e especificações, A2-1, B1, O1). Ficaram de fora, até a B2 ser aceita: migrations `20261203…`, `supabase/config.toml`, `supabase/tests`, `supabase/templates`, `supabase/.gitignore`, `docs/contrato-dados.md` e o relatório da B2. Conferido: `.env.local`, `node_modules` e `.next` não entraram; nenhuma chave no histórico |
| 03/12/2026 | B2 | ✅ aceito (2ª entrega) | Testado pelo Orquestrador no Supabase local enxuto (7 contêineres): `db reset` do zero (13 migrations) sem erro; `supabase test db` 36/36; `db lint` e `db advisors` sem nenhum alerta; migrations da B1 intactas (conferido pelo git). Catálogo: nenhuma tabela na publicação `supabase_realtime`, 15 gatilhos de aviso, uma única policy em `realtime.messages` (só leitura, só autorizado ativo, só os 15 tópicos), `anon` sem privilégio em `public`, RLS nas 17 tabelas. Pela API: 37 das 38 verificações antigas passam (a que "falha" é o `postgres_changes` do autorizado, desligado de propósito). Tempo real, 33 verificações novas: anônimo, não autorizado e inativo não entram no canal privado e não recebem nada por nenhum caminho; autorizado recebe `INSERT`, `UPDATE` e `DELETE` só com tabela, operação, id e `aluno_id`; funciona quando quem grava é um usuário comum; cliente não consegue forjar aviso para outro autorizado; tópicos de `audit_log` e `usuarios_autorizados` recusados. Link mágico de ponta a ponta no navegador: e-mail em português, entra em `/estudantes`, segundo uso do link recusado. Observações: (1) no ambiente local os canais **públicos** do Realtime continuam abertos (clientes conversam entre si, sem nenhum dado do banco); segundo o agente a CLI não tem a chave para desligar, então o item "desligar Allow public access" do checklist é obrigatório na produção e será testado na Q2; (2) pedir um tópico fora da lista derruba os outros canais da mesma conexão: a O6 só pode assinar tópicos do contrato; (3) o azul do e-mail (`#1d4ed8`) não é o da identidade (`#0b4f9e`): ajustar na B5; (4) a seção 4.2 do contrato tem uma frase antiga, a corrigir na B3 |
| 03/12/2026 | B3 | 🔨 despachada | Especificação em `docs/tarefas/B3.md` |
| 03/12/2026 | acessos | ✅ / ⏳ | A pedido do usuário: projeto Supabase criado em São Paulo (`syqwqepvujwlpvovjugt`), sem nada aplicado. Remoto do GitHub configurado; envio pendente de login com a conta dona do repositório |
| 03/12/2026 | pendências P1, P2, P3, P7, P8, P9, P10 | ⏳ | O usuário pediu à professora os modelos em branco (PAEE, PEI, estudo de caso, relatórios) e as respostas pedagógicas (dados do estudante, turmas da Educação Infantil, disciplinas, necessidades, formatos de arquivo, escala de níveis). Aguardando a resposta dela |
| 03/12/2026 | B3 | ✅ aceito | Testado pelo Orquestrador: `npm run tipos:banco` regera o arquivo idêntico, byte a byte; `src/types/database.ts` em UTF-8 sem BOM e com LF; `npx tsc --noEmit` e `npm run lint` sem erros; comparação minha entre o catálogo do banco local e os tipos: 17 tabelas, 165 colunas, 0 divergências (nulos, obrigatórios na inserção, opcionais na atualização); nada do esquema `private`; contrato na versão 1.2 com a seção de tipos e a frase antiga corrigida; só os arquivos permitidos mudaram (conferido pelo git). Observação: o comando `tipos:banco` ficou numa linha única muito longa dentro do `package.json`; funciona, mas é difícil de ler (mover para um arquivo em `scripts/` na A2-6) |
| 03/12/2026 | A2-3 | 🔨 despachada | Especificação em `docs/tarefas/A2-3.md` |
| 03/12/2026 | git | ✅ | Primeiro envio ao GitHub (`origin/main`), sem forçar: o histórico local foi unido ao README que já estava no repositório. Daqui em diante, cada entrega aceita é commitada e enviada |
| 03/12/2026 | Supabase real | ✅ | A pedido do usuário, o Orquestrador aplicou as 13 migrations aceitas no projeto de São Paulo, pelo conector. Conferência: "impressão digital" do catálogo calculada no banco local e no real (165 colunas, 126 restrições, 100 índices, 64 gatilhos, 6 funções e suas permissões, 67 policies, privilégios, RLS, comentários, bucket, carga de anos/séries e publicação do tempo real): **13 de 13 grupos idênticos**. Verificador de segurança do Supabase: nenhum alerta. O histórico de migrations do projeto real foi alinhado aos nomes dos arquivos (`20261202120001` … `20261203100006`). Nenhum usuário criado, nenhum dado de estudante |
| 03/12/2026 | Vercel | ⛔ | Criação do projeto recusada pela Vercel por falta de ligação com o GitHub. Nada foi criado |
| 03/12/2026 | A2-2 (Vercel) | 🔨 publicado, não aceito | Feito pelo Orquestrador, pelos conectores. O projeto `sistema-inclusao-ana` já existia (criado pela importação do usuário) e a integração Supabase–Vercel já tinha gravado as variáveis de produção. Primeiro deploy de produção a partir do `main` (commit `c94141c`): build sem erros em cerca de 30 s. Testado no endereço publicado: `/` e `/estudantes` sem sessão levam a `/entrar`; página de entrada abre em 375, 768 e 1280 px sem rolagem lateral, `lang="pt-BR"`, console sem erros nem avisos, nenhuma resposta 4xx/5xx; nenhuma chave, JWT ou endereço do Supabase no HTML nem nos 9 arquivos de script; tentativa de entrada com e-mail fictício e senha errada mostra "E-mail ou senha incorretos" e aparece no registro do projeto de São Paulo (e não no projeto antigo), ou seja, o site está ligado ao banco certo. Projeto real visto como visitante anônimo: API recusa as 6 tabelas testadas (`permission denied`), nenhum bucket visível, canal privado `tabela:alunos` recusado. **Pendências:** (1) chaves secretas nas variáveis da Vercel, criadas pela integração e não usadas pelo código (critério da A2-2 é "nenhuma `service_role`"); (2) cadastro público ainda ligado e canais públicos do Realtime ainda abertos no projeto real; (3) as variáveis existem só no ambiente de produção (um deploy de prévia de outro ramo subiria sem elas); (4) funções na região `iad1` (EUA) |
| 03/12/2026 | A2-3 | ✅ aceito | Testado pelo Orquestrador: `supabase db reset` do zero aplica as 13 migrations e o seed sem erro; as 17 contagens batem com a especificação (4 usuários, 3 autorizados, 13 anos/séries, 8 estudantes, 9 matrículas, 9 necessidades, 6 adaptações, 4 PAEE, 2 PEI, 3 estudos de caso, 0 avaliações, 6 competências, 12 avaliações de competência, 2 relatórios); leitura do arquivo linha a linha contra a especificação, sem diferença; o estudante que muda de ano ficou com as duas matrículas (2025 no 5º Ano e 2026 no 6º Ano), geradas pelo gatilho; rodar o seed pela segunda vez aborta com "seed.sql só pode rodar em banco local vazio" e não grava nada; os 4 usuários estão sem senha e ninguém entra com senha; `supabase test db` continua com 36 de 36; 45 verificações de acesso pela API com cada usuário do seed, entrando pelo link mágico local (os dois autorizados veem tudo, a inativa e o sem acesso entram mas não veem nem gravam nada; 3º Ano + TDAH devolve só o Bento; 7 ativos e 1 arquivado); entrada pela tela, no navegador, com o link mágico da caixa de e-mails local: a professora fictícia entra em `/estudantes` como "Professora Fictícia" (a lista ainda é a página provisória da O1; a lista real é a O2), e os usuários sem acesso e inativo veem "Seu acesso ainda não foi liberado."; busca no arquivo por senha, chave ou e-mail fora de `@exemplo.test`: nada; só os três arquivos permitidos mudaram (conferido pelo git). Observações do agente, aceitas: datas das adaptações escolhidas por ele (meados de março e de junho) e textos livres curtos, todos começando com "Exemplo fictício:" |
| 03/12/2026 | O2 | 🔨 despachada | Especificação em `docs/tarefas/O2.md` |
| 03/12/2026 | Vercel (região) | ✅ | Com o "pode" do usuário, a região das funções passou de `iad1` (EUA) para `gru1` (São Paulo) e o site foi republicado a partir do mesmo commit. Conferido: o deploy novo lista só `gru1` e uma rota dinâmica responde com `X-Vercel-Id: gru1::gru1` (borda e função em São Paulo); `/entrar` abre e o link inválido cai em `/entrar?aviso=link` |
| 03/12/2026 | O2 | ✅ aceito | Testado pelo Orquestrador. `npx tsc --noEmit`, `npm run lint` e `npm run build` sem erros; `package.json` sem mudança. No navegador, contra o build de produção (porta 3001) e com o seed, entrando pelo link mágico: 7 em "Ativos", 1 em "Arquivados" (com etiqueta), 8 em "Todos"; ordem por ano/série, turma e nome; busca "joao", "erica", "iris", "araujo" e com maiúsculas e acento acha os nomes certos; 3º Ano + TDAH devolve só o Bento, com "1 de 7 estudantes" na tela e no anúncio para leitor de tela; etapa limita os anos/séries e as turmas; filtros e busca sobrevivem a recarregar, a "Voltar para a lista" e ao voltar do navegador, e o link do menu limpa tudo; sem resultado mostra "Nenhum estudante encontrado" e "Limpar filtros" (que devolve o foco à busca); parâmetros inválidos na URL são ignorados e texto com marcação na busca não vira código; ficha mínima correta (arquivado, sem necessidade, duas necessidades) e `id` inexistente, não UUID ou com aspas cai em "Estudante não encontrado"; 375, 768 e 1280 px sem rolagem lateral, sem tabela, alvos de pelo menos 44 px; todos os campos com rótulo; ordem de teclado coerente e foco sempre visível; menor contraste medido 7,53:1; nada em `localStorage` nem `sessionStorage`; console limpo em todas as baterias. Segurança: usuários inativo e sem acesso veem só "Seu acesso ainda não foi liberado." e o HTML e a resposta de navegação da lista e da ficha não trazem nome, necessidade nem ano/série; sem sessão, lista e ficha levam a `/entrar`; nenhuma chave no código nem no build (só o teste de prefixo da própria biblioteca). Estados de erro simulados no banco local e desfeitos: sem permissão de leitura em `alunos` aparece o aviso vermelho com "Tentar de novo" na lista e na ficha; com a API local parada aparece "Não foi possível conectar à plataforma agora." sem menu, sem nome e sem dado, a sessão não é perdida e "Tentar de novo" volta à página depois que a API retorna; o log do servidor não traz e-mail nem token. `supabase test db` continua 36 de 36 depois da simulação. As três pendências da O1 foram resolvidas (clientes tipados, `NEXT_PUBLIC_SITE_URL`, `instant = false`). Observações: (1) o estado "nenhum estudante cadastrado" foi aceito pela leitura do código, porque o seed sempre tem estudantes; (2) "Estudante não encontrado" responde com código 200, por decisão explicada no relatório; (3) com pouca memória o `next dev` devolve erro 500 nas fichas (processo auxiliar do Next não inicia), então as fichas foram testadas no build de produção; (4) a variável `NEXT_PUBLIC_SITE_URL` foi criada na Vercel (produção) antes do envio |
| 03/12/2026 | O3 | 🔨 despachada | Especificação em `docs/tarefas/O3.md`. Decisões do Orquestrador: (1) o cadastro usa só os campos que existem hoje no banco, porque a P8 ainda espera a professora; campos novos entram depois, sem refazer a tela; (2) excluir estudante pede a palavra `EXCLUIR` e sugere arquivar; (3) estudante com avaliações enviadas não pode ser excluído por enquanto, só arquivado, porque o apagamento dos arquivos chega com a O5; (4) o trimestre da adaptação é escolhido à mão, sem dedução pela data, porque o calendário do colégio não foi informado |
| 03/12/2026 | O3 | 🔁 devolvido | Testado pelo Orquestrador no build de produção (porta 3001), com o seed e a professora fictícia. Passou: `npx tsc --noEmit`, `npm run lint` e `npm run build`; cadastro com duas necessidades (contador de 8 para 9 em "Todos", posição certa na lista, aviso "Estudante cadastrado." que some ao recarregar); edição de nome, turma, necessidades e observações; mudança de 3º Ano/2026 para 4º Ano/2027 com duas linhas em `aluno_matriculas`; arquivar e desarquivar; janelas com foco em "Cancelar", Tab preso, `Esc` devolvendo o foco; exclusão só com `EXCLUIR` (minúsculo não libera), voltando à lista com os filtros e sem linha órfã no banco; bloqueio por avaliação na tela e no servidor; adaptações (registrar, editar, excluir, filtro por ano no endereço, data gravada ao meio-dia de Brasília e devolvida igual, data futura e descrição vazia recusadas); aba e filtros sobrevivem a recarregar e ao "voltar"; 25 envios diretos inválidos às ações recusados e banco sem mudança (inclusive adaptação de outro estudante e exclusão sem a palavra); contas inativa e sem acesso recebem "Seu acesso não permite fazer isso." em todas as ações e não veem formulário nem dado; sem sessão, tudo vai para `/entrar`; com a API local parada, "Não foi possível salvar agora. Tente de novo." com o texto digitado mantido e a sessão preservada; necessidade desativada aparece marcada com "(desativada)" e sai da lista ao ser desmarcada; `audit_log` com o usuário certo; sem rolagem lateral em 375, 768 e 1280 px; menor contraste 5,62:1; console limpo; log do servidor sem dados pessoais; nenhuma chave secreta. **Motivo da devolução:** os links do resumo de erros têm 21 px de altura, abaixo dos 44 px do critério de alvos de toque. Detalhes em `docs/tarefas/O3.md`, seção "Devolução 1". Observação para depois: a gravação do estudante com as necessidades não é atômica (decisão explicada no relatório); se for preciso, vira função no banco |
| 03/12/2026 | O3 | ✅ aceito | Correção da devolução 1 testada pelo Orquestrador. Só `src/components/ui/ResumoDeErros.tsx` mudou. `npx tsc --noEmit`, `npm run lint` e `npm run build` sem erros. No build de produção: os links do resumo de erros medem de 44 a 56 px de altura nos três formulários (cadastro novo, aba Dados e adaptação) em 375, 768 e 1280 px, sem sobreposição e sem rolagem lateral; continuam sublinhados, com contraste 6,83:1; clique e Enter levam o foco ao campo e o foco pelo teclado é visível. Fluxo completo repetido no build novo (cadastrar com necessidade, registrar adaptação, excluir com `EXCLUIR`): contador volta a 8 e o banco local fica igual ao seed. Console limpo. Os demais testes estão na linha da devolução. Observações: (1) os campos extras do cadastro (P8) continuam esperando a professora; (2) estudante com avaliações enviadas só pode ser arquivado até a O5; (3) a gravação do estudante com as necessidades não é atômica; (4) o caso "cadastrado, mas as necessidades não foram salvas" foi aceito pela leitura do código |
| 03/12/2026 | O5 | 🔨 despachada | Especificação em `docs/tarefas/O5.md`. Passou na frente da O4, que espera os modelos de PAEE e PEI (P2). Decisões do Orquestrador: (1) tipos e tamanho seguem o que o bucket aceita hoje (PDF, JPG, PNG, WebP, até 10 MiB), porque a P10 ainda espera a professora; a lista fica em um só lugar do código; (2) o arquivo vai direto do navegador para o Storage, por URL assinada de envio, porque as funções da Vercel recusam pedidos acima de 4,5 MB; (3) ano letivo e trimestre não mudam depois do envio, porque fazem parte do caminho do arquivo; (4) a exclusão do estudante com avaliações deixa de ser bloqueada e passa a seguir o protocolo 5.2 do contrato |
