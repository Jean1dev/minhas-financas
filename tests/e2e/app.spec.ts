import { expect, test, type Page } from "@playwright/test";

async function newEntry(page: Page, entry: { type: "Despesa" | "Receita"; amount: string; description: string; category: string; date?: string; installments?: number }) {
  await page.getByRole("button", { name: "Novo lançamento" }).click();
  const dialog = page.getByRole("dialog", { name: "Novo lançamento" });
  await dialog.getByRole("button", { name: entry.type }).click();
  await dialog.getByLabel(/^Valor/).fill(entry.amount);
  await dialog.getByLabel("Descrição").fill(entry.description);
  await dialog.getByLabel("Categoria").selectOption({ label: entry.category });
  if (entry.date) await dialog.getByLabel("Data").fill(entry.date);
  if (entry.installments) {
    await dialog.getByLabel("Parcelar").check();
    await dialog.getByLabel("Número de parcelas").fill(String(entry.installments));
    await expect(dialog.getByTestId("installment-preview")).toContainText("33,34");
  }
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toBeHidden();
}

test("fluxo completo", async ({ page, request }, info) => {
  const email = `${info.project.name}@example.com`;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "Criar conta" }).click();
  await page.getByLabel("Nome").fill("Ana Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel(/Senha/).fill("senha-de-teste");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Nenhuma despesa neste mês")).toBeVisible();

  // A data padrão é hoje.
  await page.getByRole("button", { name: "Novo lançamento" }).click();
  await expect(page.getByLabel("Data")).toHaveValue(today);
  await page.getByRole("button", { name: "Fechar" }).click();

  await page.goto("/?mes=2027-01");
  await newEntry(page, { type: "Receita", amount: "500000", description: "Salário de janeiro com décimo terceiro e bônus anual da empresa", category: "Salário", date: "2027-01-05" });
  await newEntry(page, { type: "Despesa", amount: "10000", description: "Tênis", category: "Compras", date: "2027-01-31", installments: 3 });
  await expect(page.getByTestId("income")).toHaveText(/5\.000,00/);
  await expect(page.getByTestId("expense")).toHaveText(/33,34/);
  await expect(page.getByTestId("balance")).toHaveText(/4\.966,66/);
  await expect(page.getByTestId("spending-list")).toContainText("Compras");
  await expect(page.locator(".recharts-pie-sector")).toHaveCount(1);

  for (const [month, value] of [["2027-02", /33,33/], ["2027-03", /33,33/], ["2027-04", /R\$\s0,00/]] as const) {
    await page.getByRole("link", { name: "Próximo mês" }).click();
    await expect(page).toHaveURL(new RegExp(month));
    await expect(page.getByTestId("expense")).toHaveText(value);
  }

  await page.goto("/lancamentos?mes=2027-02");
  await page.getByRole("button", { name: /Tênis/ }).click();
  await page.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("button", { name: "Esta e as próximas" }).click();
  await expect(page.getByText("Nenhum lançamento neste mês")).toBeVisible();
  await page.goto("/lancamentos?mes=2027-01");
  await expect(page.getByRole("button", { name: /Tênis/ })).toContainText("1/3");

  await page.getByRole("link", { name: "Categorias" }).click();
  await page.getByRole("button", { name: "Nova categoria" }).click();
  await page.getByLabel("Nome").fill("Academia, suplementos e acompanhamento");
  await page.getByRole("button", { name: "Ícone dumbbell" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("button", { name: /^Academia/ })).toBeVisible();

  // Token: criado na tela, usado na API e revogado.
  await page.getByRole("link", { name: "Integrações" }).click();
  await page.getByRole("button", { name: "Novo token" }).click();
  await page.getByLabel("Nome").fill("Bot do Discord com nome bem comprido 123");
  await page.getByRole("button", { name: "Criar token" }).click();
  const token = await page.getByTestId("new-token").innerText();
  await page.getByRole("button", { name: "Concluir" }).click();
  await expect(page.getByText("Nunca usado")).toBeVisible();
  const callApi = () => request.get("/api/v1/categories", { headers: { Authorization: `Bearer ${token}` } });
  const { categories } = await (await callApi()).json();
  expect(categories.some((c: { name: string }) => c.name.startsWith("Academia"))).toBe(true);
  await page.reload();
  await expect(page.getByText("Último uso em")).toBeVisible();
  expect(await page.content()).not.toContain(token);

  // Nenhuma tela pode rolar para os lados.
  for (const path of ["/?mes=2027-01", "/lancamentos?mes=2027-01", "/categorias", "/integracoes"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }

  await page.getByRole("button", { name: "Revogar Bot do Discord" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Revogar" }).click();
  await expect(page.getByText("Nenhum token criado")).toBeVisible();
  expect((await callApi()).status()).toBe(401);

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/categorias");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await page.getByLabel("Senha").fill("senha-de-teste");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByTestId("balance")).toBeVisible();
});

test("PWA: manifest, ícones e página offline", async ({ page, context, request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);

  await page.goto("/login");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const key of await caches.keys()) {
      for (const req of await (await caches.open(key)).keys()) urls.push(new URL(req.url).pathname);
    }
    return urls;
  });
  expect(cached).toEqual(["/offline.html"]);

  await context.setOffline(true);
  await page.goto("/login");
  await expect(page.getByText("Você está sem conexão")).toBeVisible();
});
