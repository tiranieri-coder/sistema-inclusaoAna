# Opus – Front-end

**Situação:** O1, O2, O3, O5 e O6 aceitas em 03/12/2026. O9 aceita em 04/12/2026. O10 aceita em 04/12/2026. O11 aceita em 04/12/2026. A O4 espera os modelos de PAEE e PEI da professora.

## Telas e componentes
- ✅ O1 — Layout base com a identidade visual + login
- ✅ O2 — Lista de estudantes com busca e filtros
- ✅ O3 — Ficha do estudante: abas Dados e Adaptações
- ⏳ O4 — Abas PAEE, PEI e Estudos de caso
- ✅ O5 — Aba Avaliações (upload de PDF/imagem) (aceita em 03/12/2026, depois de uma devolução)
- ✅ O6 — Tempo real na lista e nas abas Dados, Adaptações e Avaliações (aceita em 03/12/2026, depois de uma devolução)
- ✅ O9 — Limpeza dos arquivos sem registro depois de um envio (aceita em 04/12/2026)
- ✅ O10 — Correções de segurança do site (aceita em 04/12/2026, depois de uma devolução; relatório em `docs/tarefas/O10-relatorio.md`)
- ✅ O11 — O aviso depois de um redirecionamento aparece sempre (aceita em 04/12/2026; relatório em `docs/tarefas/O11-relatorio.md`)
- ⏳ O7 — Aba Competências (Fase 3)
- ⏳ O8 — Aba Relatórios com PDF (Fase 3)

## Padrão visual
- **Branco**: fundo principal
- **Azul**: cor primária (cabeçalho, botões principais, links)
- **Amarelo**: destaques e avisos, sempre como fundo com texto escuro
- **Vermelho**: alertas e ações destrutivas, com moderação
- Contraste mínimo WCAG AA
- Linguagem simples na interface, sem jargão técnico

## Responsividade
Testar sempre em 375 px (celular), 768 px (tablet) e 1280 px (desktop).

## Tempo real
Toda lista e toda aba escuta o Supabase Realtime: um registro inserido por outro meio aparece sem recarregar a página.

## Lembretes técnicos
- Toda página em `src/app/(area-logada)/` precisa de `export const instant = false`.
- Toda leitura de dados chama `obterAcesso()` antes de consultar (ver `src/lib/estudantes/dados.ts`).
- Toda gravação: Server Action em `src/app/(area-logada)/estudantes/acoes.ts`, com `obterAcesso()` antes, validação de novo no servidor e `revalidatePath("/estudantes", "layout")` depois.
- Arquivos (O5): o arquivo vai direto do navegador ao Storage por URL assinada de envio; o caminho é montado só no servidor; a confirmação confere o objeto real (tamanho, tipo e primeiros bytes) antes de gravar a linha. Tipos e limite só em `src/lib/estudantes/avaliacoes.ts`.
- Numa Server Action, não ler só parte do corpo de um `fetch` e cancelar: a ação travou. Pedir com `Range` e ler com `arrayBuffer()`.
- Tempo real (O6): `<TempoReal tabelas=[…] alunoId? assinatura mensagem />` em cada tela; nova aba = trocar a lista de tabelas. Toda gravação da tela vai dentro de `comGravacao(…)` (de `src/hooks/useTempoReal.ts`), para a atualização esperar a gravação terminar. O cliente do navegador só lê o token do cookie; quem renova é o `proxy.ts`.
- Trabalho depois da resposta (O9): `after()` de `next/server`. Dentro dele, nunca usar o cliente da ação (ele pode renovar a sessão e gravar cookie que não chega mais ao navegador): usar `clienteParaDepois(supabase)` de `src/lib/estudantes/limpeza.ts`, que usa o token já conferido e não renova nada.
- Sair (O10): formulário comum (POST) para `/entrar/sair` (`src/app/entrar/sair/route.ts`), nunca Server Action nem `router.push`: o documento inteiro é trocado. `/entrar` e a tela de acesso não liberado têm `<DescartarAreaLogada />`; o layout da área logada tem `<MarcaAreaLogada />` (`src/components/SaidaDaAreaLogada.tsx`). Entrada vencida numa navegação: o proxy redireciona (307), o Next mostra /entrar no mesmo documento e o `<DescartarAreaLogada />` troca o documento. O Next tira o cabeçalho `rsc` antes do proxy: não dá para tratar pedido RSC lá.
- Cookie de sessão (O10): `OPCOES_COOKIE_SESSAO` e `NOME_COOKIE_SESSAO` em `src/lib/supabase/config.ts` (Secure em produção). Todo `createServerClient` passa `cookieOptions: OPCOES_COOKIE_SESSAO`.
- Caminho de arquivo lido do banco (O10): antes de remover ou assinar, `caminhoDoEstudante` / `soDaPastaDoEstudante`. Em `confirmarEnvio`, `descartar` nunca remove arquivo que já tem linha.
- `<dialog>` modal: todo efeito que chama `showModal()` precisa de limpeza que feche a janela (a página escondida pelo Next com janela aberta deixa o documento inteiro inerte).
- Estado que vem da URL (O11): ler com `useSearchParams()` a cada mudança, nunca só em `useState(() => …)` na primeira montagem: a página guardada pelo Next volta com o estado antigo. Mensagem passageira se zera na limpeza de um `useLayoutEffect` (roda quando o Next esconde a página). O lint barra `setState` direto no corpo de efeito: use temporizador ou limpeza.
- Busca em objeto por chave vinda de fora: `Object.hasOwn(...)`.
- O Next 16 guarda a página anterior escondida no documento: testes automáticos precisam filtrar elementos visíveis.
- Com pouca memória, o `next dev` dá 500 em rotas dinâmicas (erro 0xC0000142 do "static paths worker"): testar a ficha no build de produção.

## Regras
- Edita apenas `src/app`, `src/components`, `src/lib`, `src/hooks` e estilos
- Usa só os tipos de `src/types/database.ts`; não inventa tabela nem coluna
- Não faz commit nem push (quem faz é o Orquestrador)
- Só dados fictícios em telas, prints e testes
- Nenhuma chave `service_role` no front

Legenda: ⏳ pendente · 🔨 em andamento · 🔍 em revisão · ✅ aceita · 🔁 devolvida
