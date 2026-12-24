import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDatabase } from "../test-db";

const url = process.env.TEST_DATABASE_URL ?? "postgres://financas:financas@localhost:5433/financas_test";
vi.stubEnv("DATABASE_URL", url);
vi.stubEnv("BETTER_AUTH_SECRET", "segredo-usado-somente-nos-testes-123456");
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let tokens: typeof import("@/server/api-tokens");
let cats: typeof import("@/server/categories");
let categoriesRoute: typeof import("@/app/api/v1/categories/route");
let transactionsRoute: typeof import("@/app/api/v1/transactions/route");
let ana: string;
let bia: string;
let anaToken: string;
let biaToken: string;

async function signUp(email: string) {
  const { auth } = await import("@/lib/auth");
  const { user } = await auth.api.signUpEmail({ body: { name: email, email, password: "senha-de-teste" } });
  return user.id;
}

function request(path: string, token?: string, method = "GET", body?: unknown) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const listCategories = (token?: string) => categoriesRoute.GET(request("/api/v1/categories", token));
const postCategory = (token: string, body: unknown) =>
  categoriesRoute.POST(request("/api/v1/categories", token, "POST", body));
const put = (token: string, body: unknown) =>
  transactionsRoute.PUT(request("/api/v1/transactions", token, "PUT", body));
const month = async (token: string) =>
  (await (await transactionsRoute.GET(request("/api/v1/transactions?month=2027-01", token))).json()).transactions;

async function category(userId: string, name: string, type: "expense" | "income" = "expense") {
  return (await cats.listCategories(userId)).find((c) => c.name === name && c.type === type)!.id;
}

const item = (externalId: string, categoryId: string, extra = {}) => ({
  externalId,
  type: "expense",
  description: "Teste",
  amountCents: 1000,
  date: "2027-01-10",
  categoryId,
  ...extra,
});

beforeAll(async () => {
  await resetDatabase(url);
  dbModule = await import("@/db");
  schema = await import("@/db/schema");
  tokens = await import("@/server/api-tokens");
  cats = await import("@/server/categories");
  categoriesRoute = await import("@/app/api/v1/categories/route");
  transactionsRoute = await import("@/app/api/v1/transactions/route");
  ana = await signUp("ana@example.com");
  bia = await signUp("bia@example.com");
});

beforeEach(async () => {
  await dbModule.db.delete(schema.transactions);
  await dbModule.db.delete(schema.apiTokens);
  anaToken = await tokens.createApiToken(ana, { name: "Bot", validityDays: null });
  biaToken = await tokens.createApiToken(bia, { name: "Bot", validityDays: 30 });
});

afterAll(async () => {
  await dbModule?.pool.end();
});

describe("tokens", () => {
  it("guarda somente o hash e registra o último uso", async () => {
    const [before] = await dbModule.db.select().from(schema.apiTokens);
    expect(JSON.stringify(before)).not.toContain(anaToken);
    expect((await tokens.listApiTokens(ana))[0]).toMatchObject({ hint: anaToken.slice(-4), lastUsedAt: null });
    expect((await listCategories(anaToken)).status).toBe(200);
    expect((await tokens.listApiTokens(ana))[0].lastUsedAt).toBeInstanceOf(Date);
  });

  it("recusa token ausente, inválido, vencido e revogado", async () => {
    expect((await listCategories()).status).toBe(401);
    expect((await listCategories("mf_invalido")).status).toBe(401);

    await dbModule.db.update(schema.apiTokens).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await listCategories(anaToken)).status).toBe(401);
    const [expired] = await tokens.listApiTokens(ana);
    expect(expired).toMatchObject({ expired: true, lastUsedAt: null });

    const token = await tokens.createApiToken(ana, { name: "Outro", validityDays: 90 });
    const { id } = (await tokens.listApiTokens(ana)).find((t) => t.name === "Outro")!;
    expect((await listCategories(token)).status).toBe(200);
    await tokens.revokeApiToken(ana, id);
    expect((await listCategories(token)).status).toBe(401);
  });

  it("não lista nem revoga o token de outra pessoa", async () => {
    const [{ id }] = await tokens.listApiTokens(bia);
    expect((await tokens.listApiTokens(ana)).map((t) => t.id)).not.toContain(id);
    await expect(tokens.revokeApiToken(ana, id)).rejects.toThrow("não encontrado");
    expect((await listCategories(biaToken)).status).toBe(200);
  });
});

describe("categorias", () => {
  it("cria uma vez só, mesmo com chamadas simultâneas e outra grafia", async () => {
    const responses = await Promise.all([
      postCategory(anaToken, { type: "expense", name: "Mecanica", color: "#79A9E1" }),
      postCategory(anaToken, { type: "expense", name: " mecanica " }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 201]);
    const [a, b] = await Promise.all(responses.map((r) => r.json()));
    expect(a.category.id).toBe(b.category.id);
    expect(a.category.icon).toBe("tag");
    expect((await cats.listCategories(bia)).some((c) => c.name.toLowerCase() === "mecanica")).toBe(false);
  });

  it("reaproveita a arquivada e separa despesa de receita", async () => {
    const id = await category(ana, "Investimentos");
    await cats.setCategoryArchived(ana, id, true);
    const body = await (await postCategory(anaToken, { type: "expense", name: "Investimentos" })).json();
    expect(body).toMatchObject({ created: false, category: { id, type: "expense", archived: true } });
  });

  it("explica entradas inválidas", async () => {
    const response = await postCategory(anaToken, { type: "expense", name: "" });
    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain("Informe o nome.");
    expect((await postCategory(anaToken, "{")).status).toBe(400);
  });
});

describe("sincronização de lançamentos", () => {
  it("cria, repete sem duplicar e atualiza só o que mudou", async () => {
    const mercado = await category(ana, "Mercado");
    const salario = await category(ana, "Salário", "income");
    const items = [item("1", mercado), item("2", salario, { type: "income" })];
    const sync = async (list: unknown[]) => (await put(anaToken, { source: "organizze", items: list })).json();

    expect(await sync(items)).toEqual({ created: 2, updated: 0, unchanged: 0 });
    expect(await sync(items)).toEqual({ created: 0, updated: 0, unchanged: 2 });
    // Muda valor, tipo e categoria do segundo e acrescenta um terceiro.
    expect(await sync([items[0], item("2", mercado, { amountCents: 500 }), item("3", mercado)])).toEqual({
      created: 1, updated: 1, unchanged: 1,
    });
    // O que não vem no lote continua no app.
    await sync([items[0]]);
    const list = await month(anaToken);
    expect(list).toHaveLength(3);
    expect(list.filter((t: { amountCents: number; type: string }) => t.amountCents === 500 && t.type === "expense")).toHaveLength(1);
  });

  it("não mistura usuários nem origens com o mesmo externalId", async () => {
    await put(anaToken, { source: "organizze", items: [item("1", await category(ana, "Mercado"))] });
    await put(biaToken, { source: "organizze", items: [item("1", await category(bia, "Mercado"), { amountCents: 7 })] });
    await put(anaToken, { source: "outro", items: [item("1", await category(ana, "Mercado"))] });
    expect(await month(anaToken)).toHaveLength(2);
    expect((await month(biaToken)).map((t: { amountCents: number }) => t.amountCents)).toEqual([7]);
  });

  it("não grava nada se algum item for inválido", async () => {
    const mercado = await category(ana, "Mercado");
    const invalid = [
      item("2", mercado, { amountCents: 0 }),
      item("2", mercado, { date: "2027-02-30" }),
      item("2", mercado, { type: "income" }),
      item("2", await category(bia, "Mercado")),
      item("1", mercado),
    ];
    for (const bad of invalid) {
      const response = await put(anaToken, { source: "organizze", items: [item("1", mercado), bad] });
      expect(response.status).toBe(422);
    }
    expect(await month(anaToken)).toEqual([]);
  });

  it("aceita categoria arquivada", async () => {
    const id = await category(ana, "Pets");
    await cats.setCategoryArchived(ana, id, true);
    expect((await put(anaToken, { source: "organizze", items: [item("1", id)] })).status).toBe(200);
  });

  it("recusa mês inválido na consulta", async () => {
    const response = await transactionsRoute.GET(request("/api/v1/transactions?month=2027-13", anaToken));
    expect(response.status).toBe(422);
  });
});
