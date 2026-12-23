import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDatabase } from "../test-db";

const url = process.env.TEST_DATABASE_URL ?? "postgres://financas:financas@localhost:5433/financas_test";
vi.stubEnv("DATABASE_URL", url);
vi.stubEnv("BETTER_AUTH_SECRET", "segredo-usado-somente-nos-testes-123456");
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let cats: typeof import("@/server/categories");
let txs: typeof import("@/server/transactions");
let dashboard: typeof import("@/server/dashboard");
let ana: string;
let bia: string;

async function signUp(email: string) {
  const { auth } = await import("@/lib/auth");
  const { user } = await auth.api.signUpEmail({ body: { name: email, email, password: "senha-de-teste" } });
  return user.id;
}

async function category(userId: string, name: string, type: "expense" | "income" = "expense") {
  const found = (await cats.listCategories(userId)).find((c) => c.name === name && c.type === type);
  return found!.id;
}

const expense = (categoryId: string, extra = {}) => ({
  type: "expense" as const,
  description: "Teste",
  amountCents: 10000,
  date: "2027-01-31",
  categoryId,
  ...extra,
});

beforeAll(async () => {
  await resetDatabase(url);
  dbModule = await import("@/db");
  schema = await import("@/db/schema");
  cats = await import("@/server/categories");
  txs = await import("@/server/transactions");
  dashboard = await import("@/server/dashboard");
  ana = await signUp("ana@example.com");
  bia = await signUp("bia@example.com");
});

beforeEach(async () => {
  await dbModule.db.delete(schema.transactions);
});

afterAll(async () => {
  await dbModule?.pool.end();
});

describe("categorias", () => {
  it("cria as 25 padrão uma única vez por usuário", async () => {
    await Promise.all([cats.ensureDefaultCategories(ana), cats.ensureDefaultCategories(ana)]);
    const list = await cats.listCategories(ana);
    expect(list.filter((c) => c.type === "expense")).toHaveLength(21);
    expect(list.filter((c) => c.type === "income")).toHaveLength(4);
  });

  it("não deixa alterar a categoria de outra pessoa", async () => {
    const id = await category(bia, "Mercado");
    await expect(cats.updateCategory(ana, id, { name: "X", icon: "tag", color: "#000000" })).rejects.toThrow("não encontrada");
    await expect(cats.setCategoryArchived(ana, id, true)).rejects.toThrow("não encontrada");
  });

  it("arquivada mantém o histórico e não aceita lançamentos novos", async () => {
    const id = await cats.createCategory(ana, { name: "Temporária", type: "expense", icon: "tag", color: "#123456" });
    await txs.createTransaction(ana, expense(id));
    await cats.setCategoryArchived(ana, id, true);
    const [item] = await txs.listTransactions(ana, "2027-01");
    expect(item.categoryName).toBe("Temporária");
    await expect(txs.createTransaction(ana, expense(id))).rejects.toThrow("arquivada");
    await txs.updateTransaction(ana, item.id, expense(id, { description: "Corrigido" }));
  });
});

describe("isolamento entre usuários", () => {
  it("não lista, edita nem exclui lançamentos de outra pessoa", async () => {
    await txs.createTransaction(bia, expense(await category(bia, "Mercado"), { installments: 3 }));
    const [item] = await txs.listTransactions(bia, "2027-01");

    expect(await txs.listTransactions(ana, "2027-01")).toEqual([]);
    expect((await dashboard.getMonthSummary(ana, "2027-01")).expenseCents).toBe(0);
    await expect(txs.updateTransaction(ana, item.id, expense(await category(ana, "Mercado")))).rejects.toThrow("não encontrado");
    for (const scope of ["one", "following", "all"] as const) {
      await expect(txs.deleteTransaction(ana, item.id, scope)).rejects.toThrow("não encontrado");
    }
    expect(await txs.listTransactions(bia, "2027-03")).toHaveLength(1);
  });

  it("recusa categoria alheia ou de outro tipo, no app e no banco", async () => {
    const alheia = await category(bia, "Mercado");
    const salario = await category(ana, "Salário", "income");
    await expect(txs.createTransaction(ana, expense(alheia))).rejects.toThrow("categoria válida");
    await expect(txs.createTransaction(ana, expense(salario))).rejects.toThrow("categoria válida");
    for (const id of [alheia, salario]) {
      await expect(
        dbModule.db.insert(schema.transactions).values({ ...expense(id), userId: ana }),
      ).rejects.toMatchObject({ cause: { constraint: "transactions_category_owner_type_fk" } });
    }
  });
});

describe("lançamentos", () => {
  it("parcela nos meses seguintes", async () => {
    await txs.createTransaction(ana, expense(await category(ana, "Compras"), { installments: 3 }));
    const months = await Promise.all(["2027-01", "2027-02", "2027-03", "2027-04"].map((m) => txs.listTransactions(ana, m)));
    expect(months.flat().map((t) => [t.date, t.amountCents, t.installmentNumber])).toEqual([
      ["2027-01-31", 3334, 1], ["2027-02-28", 3333, 2], ["2027-03-31", 3333, 3],
    ]);
  });

  it.each([["one", [1, 3]], ["following", [1]], ["all", []]] as const)("exclui parcelas: %s", async (scope, left) => {
    await txs.createTransaction(ana, expense(await category(ana, "Compras"), { installments: 3 }));
    const [second] = await txs.listTransactions(ana, "2027-02");
    await txs.deleteTransaction(ana, second.id, scope);
    const rows = await dbModule.db.select().from(schema.transactions);
    expect(rows.map((r) => r.installmentNumber).sort()).toEqual(left);
  });

  it("editar altera só a parcela escolhida", async () => {
    const id = await category(ana, "Compras");
    await txs.createTransaction(ana, expense(id, { installments: 2 }));
    const [first] = await txs.listTransactions(ana, "2027-01");
    await txs.updateTransaction(ana, first.id, expense(id, { amountCents: 100 }));
    expect((await txs.listTransactions(ana, "2027-01"))[0].amountCents).toBe(100);
    expect((await txs.listTransactions(ana, "2027-02"))[0].amountCents).toBe(5000);
  });

  it("recusa entradas inválidas", async () => {
    const id = await category(ana, "Compras");
    const salario = await category(ana, "Salário", "income");
    await expect(txs.createTransaction(ana, expense(id, { amountCents: 0 }))).rejects.toThrow();
    await expect(txs.createTransaction(ana, expense(id, { amountCents: 2, installments: 3 }))).rejects.toThrow();
    await expect(txs.createTransaction(ana, expense(id, { date: "2027-02-30" }))).rejects.toThrow();
    await expect(txs.createTransaction(ana, expense(salario, { type: "income", installments: 2 }))).rejects.toThrow();
  });
});

it("resume o mês e agrupa as categorias menores", async () => {
  const names = ["Mercado", "Casa", "Pets", "Saúde", "Lazer e hobbies", "Viagem", "Roupas"];
  for (const [i, name] of names.entries()) {
    await txs.createTransaction(ana, expense(await category(ana, name), { amountCents: (10 - i) * 100 }));
  }
  await txs.createTransaction(ana, expense(await category(ana, "Salário", "income"), { type: "income", amountCents: 10000 }));
  await txs.createTransaction(ana, expense(await category(ana, "Casa"), { date: "2027-02-01" }));

  const summary = await dashboard.getMonthSummary(ana, "2027-01");
  expect(summary).toMatchObject({ incomeCents: 10000, expenseCents: 4900, balanceCents: 5100 });
  expect(summary.slices.map((s) => [s.name, s.totalCents])).toEqual([
    ["Mercado", 1000], ["Casa", 900], ["Pets", 800], ["Saúde", 700], ["Lazer e hobbies", 600], ["Demais categorias", 900],
  ]);
});
