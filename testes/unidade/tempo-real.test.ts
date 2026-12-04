import { describe, expect, it, vi } from "vitest";
import { aposGravacoes, avisoDoEstudante, comGravacao, conferirAviso } from "@/hooks/useTempoReal";
import { E1, E2 } from "./_dados";

const X = "60000000-0000-4000-a000-000000000001";

describe("conferirAviso", () => {
  it("T-01 normaliza maiúsculas e mantém o aluno", () => {
    expect(
      conferirAviso({ tabela: "adaptacoes", operacao: "INSERT", id: X.toUpperCase(), aluno_id: E1.toUpperCase() }, "adaptacoes"),
    ).toEqual({ tabela: "adaptacoes", operacao: "INSERT", id: X, aluno_id: E1 });
  });
  it("T-02 DELETE sem aluno_id", () => {
    expect(conferirAviso({ tabela: "alunos", operacao: "DELETE", id: E1 }, "alunos")).toEqual({
      tabela: "alunos",
      operacao: "DELETE",
      id: E1,
      aluno_id: undefined,
    });
  });
  it("T-03 aluno_id nulo vira indefinido", () => {
    expect(conferirAviso({ tabela: "alunos", operacao: "UPDATE", id: E1, aluno_id: null }, "alunos")).toEqual({
      tabela: "alunos",
      operacao: "UPDATE",
      id: E1,
      aluno_id: undefined,
    });
  });
  it("T-04 descarta campos extras", () => {
    const resultado = conferirAviso({ tabela: "alunos", operacao: "UPDATE", id: E1, nome: "x" }, "alunos");
    expect(resultado).toEqual({ tabela: "alunos", operacao: "UPDATE", id: E1, aluno_id: undefined });
    expect(resultado).not.toHaveProperty("nome");
  });
  it("T-05 null", () => {
    expect(conferirAviso(null, "alunos")).toBeNull();
  });
  it("T-06 texto", () => {
    expect(conferirAviso("texto", "alunos")).toBeNull();
  });
  it("T-07 objeto vazio", () => {
    expect(conferirAviso({}, "alunos")).toBeNull();
  });
  it("T-08 tabela diferente da esperada", () => {
    expect(conferirAviso({ tabela: "adaptacoes", operacao: "UPDATE", id: E1 }, "alunos")).toBeNull();
  });
  it("T-09 operação TRUNCATE", () => {
    expect(conferirAviso({ tabela: "alunos", operacao: "TRUNCATE", id: E1 }, "alunos")).toBeNull();
  });
  it("T-10 operação que não é texto", () => {
    expect(conferirAviso({ tabela: "alunos", operacao: 1, id: E1 }, "alunos")).toBeNull();
  });
  it("T-11 id que não é uuid", () => {
    expect(conferirAviso({ tabela: "alunos", operacao: "UPDATE", id: "123" }, "alunos")).toBeNull();
  });
  it("T-12 sem id", () => {
    expect(conferirAviso({ tabela: "alunos", operacao: "UPDATE" }, "alunos")).toBeNull();
  });
  it("T-13 aluno_id que não é uuid", () => {
    expect(
      conferirAviso({ tabela: "adaptacoes", operacao: "UPDATE", id: X, aluno_id: "abc" }, "adaptacoes"),
    ).toBeNull();
  });
  it("T-14 aluno_id que não é texto", () => {
    expect(conferirAviso({ tabela: "adaptacoes", operacao: "UPDATE", id: X, aluno_id: 5 }, "adaptacoes")).toBeNull();
  });
});

describe("avisoDoEstudante", () => {
  it("T-15 aviso da tabela alunos do mesmo estudante", () => {
    expect(avisoDoEstudante({ tabela: "alunos", operacao: "UPDATE", id: E1 }, E1.toUpperCase())).toBe(true);
  });
  it("T-16 aviso da tabela alunos de outro estudante", () => {
    expect(avisoDoEstudante({ tabela: "alunos", operacao: "UPDATE", id: E2 }, E1)).toBe(false);
  });
  it("T-17 adaptação do mesmo estudante", () => {
    expect(avisoDoEstudante({ tabela: "adaptacoes", operacao: "INSERT", id: X, aluno_id: E1 }, E1)).toBe(true);
  });
  it("T-18 adaptação de outro estudante", () => {
    expect(avisoDoEstudante({ tabela: "adaptacoes", operacao: "INSERT", id: X, aluno_id: E2 }, E1)).toBe(false);
  });
  it("T-19 adaptação sem aluno_id", () => {
    expect(avisoDoEstudante({ tabela: "adaptacoes", operacao: "INSERT", id: X }, E1)).toBe(false);
  });
  it("T-20 catálogo vale para todos", () => {
    expect(avisoDoEstudante({ tabela: "disciplinas", operacao: "UPDATE", id: X }, E1)).toBe(true);
  });
});

describe("comGravacao e aposGravacoes", () => {
  /** Gravação que só termina quando `terminar()` for chamada. */
  const gravacaoPendente = () => {
    let terminar: () => void = () => undefined;
    const promessa = comGravacao(
      () =>
        new Promise<void>((resolver) => {
          terminar = resolver;
        }),
    );
    return { promessa, terminar: () => terminar() };
  };

  it("T-30 sem gravação em andamento, executa na hora", () => {
    const fazer = vi.fn();
    aposGravacoes(fazer);
    expect(fazer).toHaveBeenCalledTimes(1);
  });

  it("T-31 com gravação em andamento, espera ela terminar", async () => {
    const g = gravacaoPendente();
    const fazer = vi.fn();
    aposGravacoes(fazer);
    expect(fazer).not.toHaveBeenCalled();
    g.terminar();
    await g.promessa;
    expect(fazer).toHaveBeenCalledTimes(1);
  });

  it("T-32 o cancelamento impede a chamada", async () => {
    const g = gravacaoPendente();
    const fazer = vi.fn();
    const cancelar = aposGravacoes(fazer);
    cancelar();
    g.terminar();
    await g.promessa;
    expect(fazer).not.toHaveBeenCalled();
  });

  it("T-33 com duas gravações, só executa depois da última", async () => {
    const g1 = gravacaoPendente();
    const g2 = gravacaoPendente();
    const fazer = vi.fn();
    aposGravacoes(fazer);
    g1.terminar();
    await g1.promessa;
    expect(fazer).not.toHaveBeenCalled();
    g2.terminar();
    await g2.promessa;
    expect(fazer).toHaveBeenCalledTimes(1);
  });

  it("T-34 devolve o resultado da gravação", async () => {
    await expect(comGravacao(async () => 42)).resolves.toBe(42);
  });

  it("T-35 gravação que falha repassa o erro e libera a espera", async () => {
    await expect(
      comGravacao(async () => {
        throw new Error("falha fictícia");
      }),
    ).rejects.toThrow("falha fictícia");
    const fazer = vi.fn();
    aposGravacoes(fazer);
    expect(fazer).toHaveBeenCalledTimes(1);
  });
});
