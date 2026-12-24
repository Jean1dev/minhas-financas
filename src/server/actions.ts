"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as apiTokens from "./api-tokens";
import * as categories from "./categories";
import { UserError } from "./errors";
import { requireUser } from "./session";
import * as transactions from "./transactions";

type Failure = { ok: false; error: string };
export type ActionResult = { ok: true } | Failure;

/** O usuário vem sempre da sessão; os dados recebidos são validados em cada função. */
async function runWithData<T>(work: (userId: string) => Promise<T>): Promise<{ ok: true; data: T } | Failure> {
  const user = await requireUser();
  let data: T;
  try {
    data = await work(user.id);
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0].message };
    console.error(error);
    return { ok: false, error: "Não foi possível salvar. Tente novamente." };
  }
  revalidatePath("/", "layout");
  return { ok: true, data };
}

async function run(work: (userId: string) => Promise<unknown>): Promise<ActionResult> {
  const result = await runWithData(work);
  return result.ok ? { ok: true } : result;
}

export async function createTransactionAction(input: z.input<typeof transactions.createTransactionSchema>) {
  return run((userId) => transactions.createTransaction(userId, input));
}

export async function updateTransactionAction(
  id: string,
  input: z.input<typeof transactions.updateTransactionSchema>,
) {
  return run((userId) => transactions.updateTransaction(userId, id, input));
}

export async function deleteTransactionAction(id: string, scope: transactions.DeleteScope) {
  return run((userId) =>
    transactions.deleteTransaction(userId, id, transactions.deleteScopeSchema.parse(scope)),
  );
}

export async function createCategoryAction(input: z.input<typeof categories.createCategorySchema>) {
  return run((userId) => categories.createCategory(userId, input));
}

export async function updateCategoryAction(
  id: string,
  input: z.input<typeof categories.updateCategorySchema>,
) {
  return run((userId) => categories.updateCategory(userId, id, input));
}

export async function setCategoryArchivedAction(id: string, archived: boolean) {
  return run((userId) => categories.setCategoryArchived(userId, id, z.boolean().parse(archived)));
}

/** Devolve o token, que só pode ser visto neste momento. */
export async function createApiTokenAction(input: z.input<typeof apiTokens.createApiTokenSchema>) {
  return runWithData((userId) => apiTokens.createApiToken(userId, input));
}

export async function revokeApiTokenAction(id: string) {
  return run((userId) => apiTokens.revokeApiToken(userId, id));
}
