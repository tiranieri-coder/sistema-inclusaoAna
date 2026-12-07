# A2-5 — Segunda devolução

**Para:** Antigravity #2 · **De:** Orquestrador · **Data:** 07/12/2026

O E-26 novo passou. O E-27 falhou na última linha, e de novo **o erro é da especificação**: o estudante foi excluído e não aparece na lista, mas a ficha antiga fica guardada e escondida pelo Next, e `getByText(NOME)` conta também o que está escondido. O teste tem de contar só o que está visível. Você fez certo em não mudar o texto esperado.

## Passos

1. Abra `testes/e2e/estudante.spec.ts`.
2. No teste E-27, troque **só a última linha**:

   de
   ```ts
   await expect(page.getByText(NOME)).toHaveCount(0);
   ```
   para
   ```ts
   await expect(page.getByText(NOME).filter({ visible: true })).toHaveCount(0);
   ```

3. Não mexa em mais nada (nem no E-24, que usa `page.goto` antes e não tem página escondida).
4. Apague `docs/tarefas/A2-5-reentrega.txt`.
5. Confira que a porta 3001 está livre.
6. Rode `npx.cmd --yes supabase db reset`. Se der erro de contêiner, rode de novo uma vez; se continuar, pare e me avise. **Não rode `supabase stop` nem `supabase start`.**
7. Rode `npm.cmd run test:e2e` (o build já existe; não precisa refazer, porque `src/` não mudou). Esperado: **34 passaram**.
8. Rode `npm.cmd run test:e2e` de novo, sem `db reset` no meio. Esperado: 34 passaram.
9. Se algum teste falhar, não mude texto esperado: deixe falhando e descreva no relatório.
10. Rode `npx.cmd tsc --noEmit` e `npm.cmd run lint`.
11. Rode `npx.cmd --yes supabase db reset` e apague a pasta `test-results`, se existir.
12. Em `docs/tarefas/A2-5-relatorio.md`, acrescente no fim "Depois da segunda devolução": resultado das duas execuções e do passo 10. Atualize a linha do E-27 na tabela.
13. Atualize `docs/notas/antigravity-2.md` e a nota no Maestri.
14. **Por último**, crie de novo `docs/tarefas/A2-5-reentrega.txt` com uma linha: `A2-5 reentregue (2)`. Não use `maestri ask` para avisar.

## O que não fazer
Igual à primeira devolução: nada em `src/**`, `supabase/**`, `playwright.config.ts`, `package.json` nem nos outros arquivos de teste; sem commit nem push; um comando pesado por vez; nada rodando ao terminar.
