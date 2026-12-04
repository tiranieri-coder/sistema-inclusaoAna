# Relatório da O11 — O aviso depois de um redirecionamento aparece sempre

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 04/12/2026

## O que mudou
Só mudou `src/components/AvisoDaUrl.tsx`. As páginas que o usam (lista e ficha), os textos e a O10 ficaram como estavam.

**Causa (a mesma que você leu):** o componente guardava o parâmetro em `useState(() => parametros.get("aviso"))`, que só roda na primeira montagem. A lista já aberta fica guardada pelo Next e volta com esse estado antigo, sem aviso. O `?aviso=excluido` nem chegava a ser lido, por isso também ficava no endereço.

**Como ficou:**
1. **O parâmetro é lido sempre que muda.** O componente usa `parametros.get("aviso")` direto, num efeito que depende desse valor. Isso cobre:
   - a página nova;
   - a página guardada que volta a aparecer (o Next roda os efeitos de novo ao mostrá-la);
   - a página que já estava na tela e recebe outro `?aviso=`.

   Como antes, o efeito tira só o `aviso` do endereço com `history.replaceState`; os outros parâmetros ficam.
2. **O aviso entra por duas esperas, como antes.** A região `role="status"` primeiro esvazia e, 150 ms depois, recebe o texto. Assim o mesmo aviso duas vezes seguidas é lido de novo.
   - Essas esperas **não** são canceladas quando o parâmetro sai do endereço, porque isso muda o valor lido e cancelaria o próprio aviso. Elas só são canceladas quando a página é escondida ou desmontada.
3. **O aviso não volta sozinho.** A limpeza de um `useLayoutEffect`, que roda quando o Next esconde a página, zera o aviso. Voltar à página pelo menu ou pelo "Voltar" do navegador, sem `?aviso=`, não traz o aviso de volta. É o padrão "Resetting stale status messages" do guia `preserving-ui-state.md`.
4. **Chave desconhecida continua ignorada**, com `Object.hasOwn`.

**Restrição do lint:** a regra `react-hooks/set-state-in-effect` proíbe `setState` direto no corpo de um efeito. Por isso o estado só muda dentro das esperas e na limpeza.

## Testes
`npx tsc --noEmit` e `npm run lint` sem erro, `npm test` com 285 de 285, `npm run build` sem erro.

Os testes rodaram no build de produção na porta 3001, banco local, com o técnico fictício e estudantes "Teste O11 …" criados pela API. Medi, a cada 150 ms, se o aviso estava visível e qual era o endereço, por 4,5 s depois do clique. Passaram **12 verificações**:

| Critério | Resultado |
|---|---|
| 1. Lista → ficha → "Excluir para sempre" | "Estudante excluído." visível a partir de ~1,2 s e até o fim da medição; endereço `/estudantes`, sem `aviso` |
| 2. Segundo estudante excluído em seguida, pela lista | O aviso apareceu de novo (~1 s) e ficou; endereço sem `aviso` |
| 3. Com situação "Todos" na lista | Aviso apareceu; `?situacao=todos` continua no endereço e o filtro continua "Todos" na tela |
| 4. Cadastrar estudante | "Estudante cadastrado." apareceu na ficha e ficou; endereço sem `aviso` |
| 5. Depois do aviso, abrir uma ficha e "Voltar" | Aviso não está lá (1,5 s de medição) |
| 5. Depois do aviso, abrir uma ficha e voltar pelo menu "Estudantes" | Aviso não está lá |
| 5. Recarregar depois de um aviso | Não repete |
| Extra: `/estudantes?aviso=constructor&busca=alice` | Nenhum aviso; `busca=alice` continua no endereço |
| Console | Nenhum erro nem aviso |

**Limpeza:** nenhum "Teste O11" sobrou. Banco com os números do seed: 8 estudantes, 6 adaptações, 9 matrículas, 9 necessidades ligadas, 0 avaliações, bucket vazio. Não rodei o `supabase db reset`, que me foi negado na O10. Porta 3001 livre e arquivo de sessão do teste apagado.

## O que não testei
- **`cadastrado-sem-necessidades`:** não testei a chave pela tela. Ela passa pelo mesmo caminho de `cadastrado`, na mesma página e no mesmo componente.

Sem commit nem push.
