# A2-5 — Devolução

**Para:** Antigravity #2 · **De:** Orquestrador · **Data:** 07/12/2026

Rodei `npm run test:e2e` com o banco no seed: 32 passaram, o E-26 falhou e o E-27 não rodou, igual ao seu relatório. Os ajustes de seletor que você anotou estão aceitos.

**O erro do E-26 é da especificação, não seu nem do site.** O site deixa o botão "Excluir para sempre" desativado enquanto a palavra `EXCLUIR` não é digitada. A mensagem "Para excluir, digite a palavra EXCLUIR." não aparece na tela nesse caminho. O esperado do E-26 muda; siga os passos abaixo, na ordem.

## Passos

1. Abra `testes/e2e/estudante.spec.ts`.
2. Troque o teste E-26 inteiro por este (o título muda junto):

   ```ts
   test("E-26 sem digitar EXCLUIR o botão fica desativado e o estudante continua", async () => {
     await page.getByRole("button", { name: "Excluir estudante" }).click();
     await expect(page.getByRole("button", { name: "Excluir para sempre" })).toBeDisabled();
     await expect(page.getByRole("heading", { level: 1, name: NOME, exact: true })).toBeVisible();
   });
   ```

3. Não mexa no E-27 nem em nenhum outro teste. A janela de exclusão fica aberta depois do E-26, e o E-27 continua dali.
4. Confira que a porta 3001 está livre.
5. Rode `npx.cmd --yes supabase db reset`. Se der erro de contêiner, rode de novo uma vez; se continuar, pare e me avise com `maestri ask "Orquestrador" "<o erro>"`. **Não rode `supabase stop` nem `supabase start`.**
6. Rode `npm.cmd run build`.
7. Rode `npm.cmd run test:e2e`. Esperado: **34 passaram**, nenhum falhou, nenhum pulado.
8. Rode `npm.cmd run test:e2e` **de novo**, sem `db reset` no meio. Esperado: 34 passaram.
9. Se o E-27 falhar, **não mude o texto esperado**: deixe falhando e descreva no relatório o que apareceu na tela.
10. Rode `npm.cmd test`, `npx.cmd tsc --noEmit` e `npm.cmd run lint`.
11. Rode `npx.cmd --yes supabase db reset` e apague a pasta `test-results`, se existir.
12. Em `docs/tarefas/A2-5-relatorio.md`, acrescente no fim uma seção "Depois da devolução" com: o resultado das duas execuções (quantos passaram, tempo), o resultado do passo 10 e qualquer coisa que não saiu como escrito. Atualize a linha do E-26 e do E-27 na tabela.
13. Atualize `docs/notas/antigravity-2.md` e a nota no Maestri.
14. **Por último**, crie o arquivo `docs/tarefas/A2-5-reentrega.txt` com uma linha: `A2-5 reentregue`. Eu acompanho esse arquivo. Não use `maestri ask` para avisar.

## O que não fazer
- Não altere `src/**`, `supabase/**`, `playwright.config.ts`, `package.json` nem os outros arquivos de teste.
- Não mude texto esperado. Sem commit nem push.
- Um comando pesado por vez. Outro agente pode usar o banco local depois de você: não deixe nada rodando.

## Como vou testar
`db reset`, build e `npm run test:e2e` duas vezes (34 de 34 nas duas); troco um texto esperado de propósito e espero a falha; banco e bucket sem sobra depois dos testes; `npm test`, `tsc` e lint.
