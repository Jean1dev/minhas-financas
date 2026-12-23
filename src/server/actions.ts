"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as categories from "./categories";
import { UserError } from "./errors";
import { requireUser } from "./session";
import * as transactions from "./transactions";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** O usuário vem sempre da sessão; os dados recebidos são validados em cada função. */
async function run(work: (userId: string) => Promise<unknown>): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await work(user.id);
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0].message };
    console.error(error);
    return { ok: false, error: "Não foi possível salvar. Tente novamente." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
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
