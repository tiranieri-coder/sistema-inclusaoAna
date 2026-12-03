# Relatório O5: ficha do estudante, aba "Avaliações"

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 03/12/2026
**Base:** Next.js 16.5.0 e `@supabase/storage-js` 2.120.0. Antes de decidir o caminho do envio, li a API instalada do `storage-js` (`createSignedUploadUrl`, `uploadToSignedUrl`, `info`, `exists`, `createSignedUrl`, `remove`) e, na documentação do Next, a parte de Server Actions (inclusive "Sequential dispatch on the client").

## O que foi feito

| Item | Onde | Resumo |
|---|---|---|
| 1. Aba "Avaliações" | `[id]/page.tsx`, `[id]/AbaAvaliacoes.tsx` | Terceira aba (`?aba=avaliacoes`), no mesmo padrão das outras: endereço, recarregar, "voltar" e filtros da lista preservados. A lista vai da mais recente para a mais antiga (ano letivo, trimestre, data). Cada item mostra:<br>• título;<br>• disciplina, com "(desativada)" quando for o caso;<br>• "2026 · 1º trimestre · 10/03/2026";<br>• "PDF" ou "Imagem" e o tamanho ("1,2 MB");<br>• as observações;<br>• os botões Abrir, Editar e Excluir.<br>Filtros no endereço: `ano_letivo` (padrão: o ano do estudante; ou "Todos os anos") e `disciplina` (padrão: "Todas as disciplinas"). Contador "N avaliações". Estados:<br>• carregando;<br>• vazio: "Nenhuma avaliação enviada neste ano." + "Enviar avaliação";<br>• sem resultado para o filtro: "Nenhuma avaliação encontrada com estes filtros." + "Limpar filtros";<br>• erro ao carregar: "Tentar de novo". |
| 2. Enviar avaliação | `[id]/FormularioAvaliacao.tsx`, `src/components/ui/CampoArquivo.tsx`, `src/lib/estudantes/avaliacoes.ts`, `acoes-avaliacoes.ts` | Campos: arquivo, título, disciplina (só ativas), ano letivo (o do estudante), trimestre (sem pré-seleção), data (hoje, sem data futura, gravada ao meio-dia de Brasília) e observações. O arquivo recusado é avisado **antes** de enviar: tipo, HEIC, mais de 10 MiB, vazio e conteúdo que não bate com o tipo (`.exe` renomeado). Durante o envio: botão "Enviando…" sem envio duplo, barra de progresso com porcentagem e anúncio "Enviando o arquivo…" e depois "Avaliação enviada.". O item aparece sem recarregar e o filtro passa ao ano dele. Em erro, os campos e o arquivo escolhido continuam. |
| 3. Abrir | `abrirAvaliacao` | URL assinada de **60 s**, gerada só no clique, a partir do `id` da avaliação e do `id` do estudante. O caminho nunca vai para o navegador. Abre em nova aba (veja "Pop-up"). |
| 4. Editar e excluir | `salvarAvaliacao`, `excluirAvaliacao` | Editar muda título, disciplina, data e observações. Ano letivo e trimestre aparecem como texto, com "Para mudar o ano ou o trimestre, exclua e envie de novo.", e o arquivo não é trocado. Excluir pede confirmação ("Excluir esta avaliação? O arquivo também será apagado. Não dá para desfazer.", "Cancelar" em foco) e segue a ordem do contrato: primeiro o arquivo, depois a linha. |
| 5. Exclusão do estudante | `acoes.ts` (`excluirEstudante`), `[id]/AcoesDoCadastro.tsx` | Saiu o bloqueio da O3. Segue o protocolo 5.2: caminhos, remoção em lote, linhas de `avaliacoes`, e só então o estudante. A janela agora diz "as avaliações enviadas e os arquivos delas" e "Este estudante tem N avaliações enviadas.". |

Arquivos novos:
- `src/lib/estudantes/avaliacoes.ts`: tipos aceitos, assinatura de cada formato, limite, caminho e validação, **num só lugar**;
- `src/lib/estudantes/gravacao.ts`: acesso, log e `removerArquivos`, comuns às duas listas de ações;
- `src/app/(area-logada)/estudantes/acoes-avaliacoes.ts`, `[id]/AbaAvaliacoes.tsx`, `[id]/FormularioAvaliacao.tsx`;
- `src/components/ui/CampoArquivo.tsx`.

Alterados: `acoes.ts` (passa a usar `gravacao.ts`; exclusão completa), `dados.ts` (`carregarAvaliacoes` e o número de avaliações na ficha), `[id]/page.tsx` (terceira aba) e `[id]/AcoesDoCadastro.tsx`.

Nenhuma biblioteca nova, e o `package.json` não mudou.

## Caminho escolhido para o envio (o arquivo não passa pelo servidor do site)

1. **`prepararEnvio`** (Server Action):
   - chama `obterAcesso()`;
   - valida todos os campos e os dados do arquivo (nome, tipo, tamanho);
   - confere no banco o estudante e a disciplina ativa;
   - **monta o caminho** `<aluno_id>/<ano_letivo>/t<trimestre>/<uuid>.<ext>`, com `randomUUID()` do servidor e extensão pelo tipo aceito, nunca pelo nome;
   - pede `createSignedUploadUrl(caminho)` com o cliente da sessão;
   - devolve a URL de envio e o caminho.
2. **O navegador envia o arquivo direto ao Storage** com `PUT` nessa URL. Uso `XMLHttpRequest` para ter a porcentagem (`upload.onprogress`) sem biblioteca nova. Os cabeçalhos são o tipo do arquivo, `x-upsert: false` e a chave pública. A URL de envio vale só para aquele caminho e não abre nada.
3. **`confirmarEnvio`** (Server Action):
   - chama `obterAcesso()` e valida tudo de novo;
   - confere que o caminho segue o padrão **e** é daquele estudante, ano e trimestre, e que nenhuma linha já o usa;
   - confere o objeto real com `info()`: existe, tamanho entre 1 byte e 10 MiB, tipo guardado igual ao da extensão;
   - lê os **16 primeiros bytes** do objeto (URL assinada de 30 s, pedido com `Range`, só no servidor) e confere a assinatura do formato;
   - só então grava a linha, com `tamanho_bytes` e `tipo_mime` **reais**, e `nome_arquivo_original` só com o nome (sem pasta, sem caracteres de controle, até 200).

Prova de que o arquivo não passa pelo site: no teste, o maior pedido recebido pelas ações do servidor teve **1.476 bytes** (10 pedidos), enquanto os 5 arquivos, incluindo o de **6 MB**, foram por `PUT` direto para `…/storage/v1/object/upload/sign/…`.

### Dois problemas no caminho, já resolvidos
- **A confirmação travava no servidor.** Eu lia só o começo da resposta do `fetch` com `Range` e cancelava o resto. Dentro da Server Action isso travou: a ação nunca respondia, o arquivo ficava no Storage e a tela ficava em "Enviando o arquivo…". Achei o ponto com marcas temporárias de etapa no log, já removidas, e no Node puro a mesma leitura funcionava. A correção: pedir só os 16 bytes com `Range` (o Storage responde 206) e ler com `arrayBuffer()`, com prazo de 10 s (`AbortSignal.timeout`).
- **Sem `startTransition` em volta das etapas.** O envio chama duas ações do servidor em sequência, e o Next despacha uma de cada vez. Tirei a transição por precaução e controlo o "Enviando…" com estado próprio. Não confirmei se a transição sozinha causava trava: a causa comprovada foi a leitura parcial.

As sobras desses testes (arquivos sem linha) foram apagadas.

## Onde ainda pode sobrar arquivo sem linha

O servidor remove o arquivo em toda recusa **depois** de o arquivo subir, quando o caminho é mesmo deste envio: dados inválidos, tipo, tamanho ou assinatura errados, disciplina inválida, erro ao gravar a linha. Isso **não** é feito quando o caminho é de outro estudante ou já tem linha, para um pedido forjado não apagar arquivo alheio. Ainda pode sobrar arquivo sem linha quando:
1. a aba é fechada, a rede cai ou o computador desliga **entre** o fim do `PUT` e a confirmação;
2. a confirmação falha e a remoção também falha, por exemplo com o Storage fora do ar logo depois do envio. Fica registrado no log como "Falha ao remover arquivo de envio não confirmado", sem caminho;
3. alguém com acesso liberado usa a URL de envio fora da tela e nunca confirma.

Sugestão para o back-end: uma rotina que compare o bucket com `avaliacoes` e apague objetos sem linha com mais de algumas horas.

**Exclusão do estudante, ponto a ponto:**

| Falha em | O que acontece |
|---|---|
| Listar os caminhos | Nada é apagado; aparece "Não foi possível excluir agora. Tente de novo." |
| Remover os arquivos (erro, ou algum continua lá: confiro um por um com `exists()`) | Nada mais é apagado; mesma mensagem |
| Apagar as linhas de `avaliacoes` | Os arquivos já saíram e as linhas ficam apontando para arquivos que não existem; mesma mensagem. Numa nova tentativa, a remoção passa direto (arquivo que não existe conta como removido) e as linhas saem |
| Apagar o estudante (ex.: uma avaliação nova chegou no meio) | Estudante, linhas e arquivos novos ficam; mesma mensagem |

Na exclusão de **uma** avaliação: se a remoção do arquivo falhar, a linha fica e aparece "Não foi possível excluir agora. Tente de novo.". Arquivo que já não existe não impede apagar a linha.

## Pop-up ("Abrir")
A nova aba é aberta **no próprio clique** (`window.open("", "_blank")`), antes de esperar o servidor. Assim o bloqueador de pop-up não barra, porque a abertura vem de um gesto da pessoa. A aba mostra "Abrindo o arquivo…". Quando a URL assinada chega, faço `janela.opener = null` (a aba nova não tem acesso à ficha; testado) e `location.replace(url)`. Se a geração falhar, a aba é fechada e a ficha mostra "Não foi possível abrir o arquivo agora. Tente de novo.". Se o navegador ainda assim bloquear, aparece "O navegador bloqueou a nova aba. Permita janelas deste site e tente de novo.". A URL **não** é posta em nenhum elemento da página.

## Segurança
- Toda ação começa com `obterAcesso()` e usa o cliente da sessão; nunca `service_role`. Para quem não está liberado, a resposta é "Seu acesso não permite fazer isso.", sem URL de envio nem de leitura.
- O navegador nunca escolhe o caminho. Abrir, editar e excluir recebem `id` da avaliação + `id` do estudante e conferem `.eq("id").eq("aluno_id")`.
- Validação de novo no servidor:
  - obrigatórios, tamanhos, ano de 2000 a 2100, trimestre de 1 a 3, data não futura em Brasília, UUIDs;
  - tipo declarado e tamanho declarado;
  - no banco, disciplina ativa (na edição, também a atual) e estudante existente.
- Log sem nome de estudante, título, nome de arquivo, caminho, URL, e-mail ou token. Depois de todos os testes, o log do `next start` tinha **uma** linha: `[plataforma] Falha ao confirmar envio: Error caminho fora do padrão`, do teste de caminho de outro estudante.
- Nada em `localStorage`/`sessionStorage`. Nenhuma URL pública: não uso `getPublicUrl`, e o teste confirmou que `/object/public/…` não funciona.

## Decisões
- **Tipos e limite num só lugar** (`TIPOS_ACEITOS` e `LIMITE_BYTES` em `src/lib/estudantes/avaliacoes.ts`). Cada tipo tem extensão, palavra ("PDF"/"Imagem") e assinatura (primeiros bytes). Aceitar HEIC no futuro é acrescentar uma linha, além de liberar o tipo no bucket.
- **Conteúdo conferido pela assinatura**, na tela (lendo os primeiros bytes do arquivo escolhido) e no servidor (lendo o objeto). Assim o `.exe` renomeado para `.pdf` é recusado antes de subir.
- **Campo de arquivo:** o `<input type="file">` nativo fica escondido visualmente, mas é ele que recebe o foco pelo teclado, com rótulo "Arquivo", ajuda "PDF, JPG, PNG ou WebP, até 10 MB." e erro ligados. O contorno de foco aparece no botão visível ao lado ("Escolher arquivo"/"Trocar arquivo"). Depois da escolha: nome, tamanho e "Remover arquivo", que devolve o foco ao campo.
- **Ano letivo e trimestre fixos depois do envio**, como pede a especificação, porque o caminho depende deles.
- **Filtro de disciplina** lista as ativas e as desativadas que aparecem nas avaliações do estudante.

### Textos de tela que não estavam na especificação (para sua revisão)
- "O arquivo está vazio. Escolha outro arquivo." (o texto do caso "vazio" não estava escrito)
- "Escolha o arquivo da avaliação.", "Escreva o título da avaliação.", "Escolha a disciplina.", "Escolha o trimestre."
- "O armazenamento recusou o arquivo. Confira o tipo e o tamanho e tente de novo." (recusa do Storage no `PUT`)
- "O arquivo não chegou ao armazenamento. Envie de novo." (confirmação de objeto que não existe)
- "Esta avaliação não foi encontrada. Ela pode ter sido excluída."
- "Nenhuma avaliação enviada." (com "Todos os anos") e "Nenhuma avaliação encontrada com estes filtros."
- "O navegador bloqueou a nova aba. Permita janelas deste site e tente de novo."
- "Avaliação salva." e "Avaliação excluída."

## Como reproduzir cada estado de erro
1. **Arquivo recusado na tela:** escolher `.txt`, `.heic`, um PDF de mais de 10 MiB, um arquivo vazio ou um `.exe` renomeado para `.pdf` e clicar em "Enviar avaliação". A mensagem aparece junto do campo e no resumo, e nada vai para o Storage (conferido).
2. **Campos obrigatórios ou data futura:** enviar sem título, disciplina ou trimestre, ou com data depois de hoje.
3. **Sem conexão ao enviar:** DevTools → Network → "Offline" e enviar. Aparece "Não foi possível enviar agora. Tente de novo.", e campos e arquivo ficam. (Comportamento do código; nesta tarefa não simulei a rede caída no envio.)
4. **Storage parado** (seu teste com o contêiner): parado antes do envio, o `prepararEnvio` não consegue a URL e aparece "Não foi possível enviar agora. Tente de novo."; parado entre o `PUT` e a confirmação, a confirmação falha com a mesma mensagem e o arquivo pode sobrar (item 2 de "Onde ainda pode sobrar…"). Não testei com o contêiner parado, porque não mexo nos contêineres.
5. **Envio direto burlado** (reenvio do POST da ação com o cabeçalho `Next-Action`, campos `_1_<nome>`). Recusados no meu teste:
   - no preparo: data futura, trimestre 7, tipo `application/x-msdownload`, tamanho de 11 MiB;
   - na confirmação: caminho de outro estudante, objeto inexistente ("O arquivo não chegou ao armazenamento."), tipo trocado (caminho `.pdf` declarado como PNG), confirmação repetida (não cria segunda linha);
   - Abrir e Editar com `id` de avaliação do "Teste O5" e `alunoId` do Bento: "Esta avaliação não foi encontrada.", sem URL;
   - Editar com data futura.

   Em todos, o banco e o bucket ficaram iguais.
6. **Erro ao abrir:** com o Storage parado, "Abrir" fecha a aba nova e mostra "Não foi possível abrir o arquivo agora. Tente de novo." (não testado: depende de parar o contêiner).
7. **Erro ao excluir:** com o Storage parado, a remoção falha, a linha fica e aparece "Não foi possível excluir agora. Tente de novo." (não testado: depende de parar o contêiner).
8. **Erro ao carregar a aba:** como nas outras abas, trocar temporariamente a tabela em `carregarAvaliacoes()` (`dados.ts`).

## Contraste das cores novas (WCAG 2.1)

| Elemento | Cores | Razão | AA |
|---|---|---|---|
| Borda tracejada do campo de arquivo (não texto) | `borda` sobre `branco` | 4,83:1 | ✅ |
| Barra de progresso: parte enviada sobre o trilho (não texto) | `azul` sobre `linha` | 5,74:1 | ✅ |
| Texto "Enviando o arquivo… N%" | `texto` sobre `branco` | 15,72:1 | ✅ |
| Nome e tamanho do arquivo escolhido; "Nenhum arquivo escolhido." | `texto` / `texto-suave` sobre `branco` | 15,72:1 / 7,53:1 | ✅ |
| "Remover arquivo" e "Excluir" (perigo secundário) | `vermelho-escuro` sobre `branco`, borda `vermelho` | 7,81:1 / 5,62:1 | ✅ |
| Botão "Abrir" (primário) | `branco` sobre `azul` | 8,00:1 | ✅ |

As outras cores (etiqueta de disciplina, avisos, janelas) são as já medidas na O3.

## Como foi testado
- `npm run lint` e `npx tsc --noEmit`: sem erros. `npm run build`: passou; o último build, já sem as marcas de depuração, é o que foi testado.
- **Build de produção** (`next start -p 3001`), um comando pesado por vez, com de 0,08 a 0,23 GB livres. A 3001 foi desligada no fim e a porta conferida como livre. Não toquei no `next dev` nem nos contêineres.
- **Navegador** (Chrome sem janela, `playwright-core` fora do projeto), com a professora fictícia, a inativa e a sem acesso: **97 verificações, todas passaram; console do navegador limpo**. Arquivos de teste gerados na hora e todos fictícios: PDF com o texto "Teste O5 - documento ficticio", PNG/JPG/WebP desenhados num canvas com "Teste O5", PDF de 6 MB, PDF de 10,5 MB, arquivo vazio, `.heic`, `.exe` renomeado e `.txt`. Principais resultados:
  - um PDF e três imagens enviados, com os dados certos na lista. No banco, 5 linhas com caminho no padrão (ano e trimestre do caminho iguais aos da linha) e tipos reais. No Storage, os 5 objetos com tamanho e tipo iguais aos do banco (6.291.456 bytes no de 6 MB);
  - recusas na tela (tipo, HEIC, 10,5 MB com "O arquivo tem 10,5 MB. O limite é 10 MB.", vazio, `.exe` renomeado, `.txt`, data futura), sem nada no Storage;
  - Abrir: nova aba com o PDF (200, `application/pdf`) e a imagem (`image/png`). Sem a assinatura: 400. URL pública: 400. Anônimo direto: 400. Depois de 76 s a URL assinada dá 400. O código-fonte e o HTML não têm caminho, URL assinada nem `token=`;
  - Editar: título, disciplina, data e observações mudaram no banco; ano, trimestre e caminho não;
  - Excluir: `Esc` e "Cancelar" não apagam; confirmar apaga o arquivo e a linha;
  - exclusão do estudante com 4 avaliações: a janela diz "Este estudante tem 4 avaliações enviadas."; depois, nada no banco (`alunos`, `avaliacoes`, `aluno_matriculas`) e a pasta dele no bucket ficou vazia;
  - filtros por ano e disciplina no endereço; recarregar e "voltar" mantêm aba e filtros; "Limpar filtros" volta ao padrão;
  - envios burlados (item 5 acima) e contas sem acesso e inativa: ações recusadas, sem URL; aba sem nenhum dado no código-fonte; o Storage não lista nada com o token delas;
  - 375, 768 e 1280 px sem rolagem horizontal, com nome de arquivo e título compridos. **Todos os alvos de toque** com pelo menos 44 px na aba, no formulário com erros (inclusive os links do resumo) e na janela de exclusão;
  - teclado: o campo de arquivo recebe o foco, com rótulo e ajuda ligados, e o contorno aparece no botão ao lado.
- **Limpeza:** nenhum estudante "Teste O5", nenhuma linha em `avaliacoes`, **bucket vazio**, seed com os 8 estudantes. Os arquivos de sessão do teste, que guardavam tokens, foram apagados.

## Autoavaliação contra os critérios de aceite

| Critério | Situação |
|---|---|
| `npm run lint`, `npx tsc --noEmit` e `npm run build` sem erros | ✅ |
| PDF e imagem aparecem com os dados certos; caminho no padrão, tipo e tamanho reais; objeto existe | ✅ (PDF, PNG, JPG e WebP) |
| Arquivo de 6 MB enviado (não passa pelo servidor do site) | ✅ (maior pedido às ações: 1.476 bytes) |
| Recusados na tela e sem sobrar nada no Storage: tipo, HEIC, mais de 10 MiB, vazio | ✅ (e também o `.exe` renomeado) |
| "Abrir" mostra o arquivo; URL fora do código-fonte; expira; sem assinatura não abre | ✅ |
| Editar muda título, disciplina, data e observações; ano e trimestre não | ✅ |
| Excluir avaliação apaga arquivo e linha; Cancelar e `Esc` não apagam | ✅ |
| Excluir estudante com avaliações apaga arquivos, linhas e estudante, sem órfãos | ✅ |
| Filtros por ano e disciplina no endereço; aba e filtros sobrevivem a recarregar e ao "voltar" | ✅ |
| Validação do servidor recusa dados inválidos com a tela burlada | ✅ (todos os casos pedidos, mais o objeto inexistente e a confirmação repetida) |
| Quem não é autorizado não vê, não envia, não abre e não exclui | ✅ |
| AA, teclado, três larguras, alvos de 44 px, console limpo | ✅ |
| Nada fora dos arquivos permitidos; nenhuma chave secreta; `Teste O5` apagados; bucket vazio | ✅ |

## Correção da devolução 1

### 1. Excluir o estudante apaga tudo da pasta dele no bucket

**O que mudou:**
- `src/lib/estudantes/gravacao.ts`:
  - nova função `listarPasta(supabase, pasta)`: lista **todos** os arquivos abaixo de `<aluno_id>/`, em qualquer ano e trimestre, com ou sem linha em `avaliacoes`. Usa `storage.list()` com o cliente da sessão; percorre as subpastas (as pastas vêm sem `id`, os arquivos com `id`) em páginas de 1000. Se qualquer listagem falhar, devolve `null` e registra no log, sem caminho;
  - `removerArquivos` passou a remover em lotes de até 1000 caminhos.
- `excluirEstudante` (`src/app/(area-logada)/estudantes/acoes.ts`), na ordem do protocolo 5.2:
  1. confere que o `id` é UUID **e** que o estudante existe. Só então esse `id` vira o prefixo da pasta;
  2. lista os caminhos das linhas de `avaliacoes` **e** a pasta inteira no bucket, juntando as duas listas sem repetição;
  3. se a listagem falhar, para, sem apagar nada, com "Não foi possível excluir agora. Tente de novo.";
  4. remove todos os arquivos. Se a remoção falhar ou algum arquivo continuar lá, para com a mesma mensagem, sem apagar nenhuma linha;
  5. apaga as linhas de `avaliacoes` e então o estudante (o resto sai em cascata).

  Sem `service_role`: tudo com a sessão de quem entrou, sob as policies do Storage.

### 2. Mensagem de arquivo grande

**O que mudou:** só `MSG_ARQUIVO.grande` em `src/lib/estudantes/avaliacoes.ts`, que continua sendo usada pela tela e pelo servidor. O tamanho é arredondado para uma casa:
- se der 10 MB ou menos: "O arquivo tem mais de 10 MB. O limite é 10 MB.";
- senão, mostra o tamanho com uma casa: "O arquivo tem 12,4 MB. O limite é 10 MB.".

| Tamanho | Mensagem |
|---|---|
| 10 MiB + 1 byte | "O arquivo tem mais de 10 MB. O limite é 10 MB." |
| 10 MiB + 4 KB (10.489.856) | "O arquivo tem mais de 10 MB. O limite é 10 MB." |
| 12.000.000 bytes | "O arquivo tem 11,4 MB. O limite é 10 MB." |
| 12 MiB | "O arquivo tem 12,0 MB. O limite é 10 MB." |

### Verificação
- `npm run lint` e `npx tsc --noEmit` sem erros; `npm run build` passou.
- Testes no build de produção (`next start -p 3001`, desligado ao terminar, com a porta conferida como livre). **17 verificações, todas passaram:**
  - **Roteiro da devolução:**
    - estudante "Teste O5 Pasta"; primeiro envio com a **confirmação cortada** (o `PUT` passou e o segundo `POST` com `Next-Action` foi abortado), mostrando "Não foi possível enviar agora. Tente de novo.";
    - novo envio de 2026 e um de **2025** (dois anos letivos);
    - antes: 2 linhas, 3 objetos na pasta, 1 sem linha;
    - excluído com `EXCLUIR`: **pasta vazia no Storage**, inclusive o arquivo sem linha, e nada no banco.
  - **Estudante sem avaliação nenhuma:** a janela não mostra contagem; excluído normalmente.
  - **Mensagens:** as quatro da tabela acima aparecem na tela, sem nenhum `PUT`. No envio direto a `prepararEnvio` com `arquivoTamanho` = 10.485.761, o servidor responde "O arquivo tem mais de 10 MB. O limite é 10 MB.".
- Console do navegador: só as duas linhas `ERR_CONNECTION_RESET` das quedas que eu provoquei de propósito. Log do servidor: nenhuma linha.
- **Não testei a exclusão com o Storage parado**, porque não mexo nos contêineres. Pelo código, se a listagem ou a remoção falhar, a ação para antes de apagar qualquer linha e mostra "Não foi possível excluir agora. Tente de novo.".
- **Limpeza:** nenhum estudante "Teste O5", nenhuma linha em `avaliacoes`, bucket vazio, seed com 8 estudantes. Arquivos de sessão do teste apagados.
