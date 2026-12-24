import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { categories, transactions, type EntryType } from "@/db/schema";
import { isValidDate, monthRange } from "@/lib/dates";
import { buildInstallments, MAX_INSTALLMENTS } from "@/lib/installments";
import { MAX_AMOUNT_CENTS } from "@/lib/money";
import { UserError } from "./errors";

const transactionFields = {
  type: z.enum(["expense", "income"]),
  description: z.string().trim().min(1, "Informe a descrição.").max(120, "Use até 120 caracteres na descrição."),
  amountCents: z
    .number()
    .int()
    .positive("Informe um valor maior que zero.")
    .max(MAX_AMOUNT_CENTS, "O valor máximo é R$ 10 milhões."),
  date: z.string().refine(isValidDate, "Informe uma data válida."),
  categoryId: z.uuid("Escolha uma categoria."),
};

export const updateTransactionSchema = z.object(transactionFields);
export const createTransactionSchema = z
  .object({
    ...transactionFields,
    installments: z
      .number()
      .int()
      .min(1)
      .max(MAX_INSTALLMENTS, `O máximo é ${MAX_INSTALLMENTS} parcelas.`)
      .default(1),
  })
  .refine((t) => t.type === "expense" || t.installments === 1, "Só despesas podem ser parceladas.")
  .refine((t) => t.amountCents >= t.installments, "O valor é baixo demais para esse número de parcelas.");

export const MAX_SYNC_ITEMS = 500;

export const syncTransactionsSchema = z.object({
  source: z.string().trim().min(1, "Informe a origem.").max(40, "Use até 40 caracteres na origem."),
  items: z
    .array(
      z.object({
        ...transactionFields,
        externalId: z.string().trim().min(1, "Informe o externalId.").max(100, "Use até 100 caracteres no externalId."),
      }),
    )
    .min(1, "Informe ao menos um lançamento.")
    .max(MAX_SYNC_ITEMS, `O máximo é ${MAX_SYNC_ITEMS} lançamentos por vez.`)
    .refine((items) => new Set(items.map((i) => i.externalId)).size === items.length, "Há externalId repetido."),
});

export const deleteScopeSchema = z.enum(["one", "following", "all"]);
export type DeleteScope = z.infer<typeof deleteScopeSchema>;

async function assertCategory(userId: string, categoryId: string, type: EntryType, currentCategoryId?: string) {
  const [category] = await db
    .select({ type: categories.type, archivedAt: categories.archivedAt })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)));
  if (!category || category.type !== type) throw new UserError("Escolha uma categoria válida.");
  // Uma categoria arquivada só continua valendo no lançamento que já a usava.
  if (category.archivedAt && categoryId !== currentCategoryId) {
    throw new UserError("Essa categoria está arquivada.");
  }
}

async function findOwned(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, z.uuid().parse(id)), eq(transactions.userId, userId)));
  if (!row) throw new UserError("Lançamento não encontrado.");
  return row;
}

export async function listTransactions(userId: string, month: string) {
  const { start, end } = monthRange(month);
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      description: transactions.description,
      amountCents: transactions.amountCents,
      date: transactions.date,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
      installmentNumber: transactions.installmentNumber,
      installmentCount: transactions.installmentCount,
    })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.userId, userId), gte(transactions.date, start), lt(transactions.date, end)))
    .orderBy(desc(transactions.date), desc(transactions.createdAt), desc(transactions.id));
}

export type TransactionItem = Awaited<ReturnType<typeof listTransactions>>[number];

export async function createTransaction(userId: string, input: z.input<typeof createTransactionSchema>) {
  const { installments, amountCents, date, ...data } = createTransactionSchema.parse(input);
  await assertCategory(userId, data.categoryId, data.type);

  if (installments === 1) {
    await db.insert(transactions).values({ ...data, userId, amountCents, date });
    return;
  }

  const installmentGroupId = randomUUID();
  // Um único INSERT: ou todas as parcelas são gravadas, ou nenhuma.
  await db.insert(transactions).values(
    buildInstallments(amountCents, installments, date).map((part) => ({
      ...data,
      userId,
      amountCents: part.amountCents,
      date: part.date,
      installmentGroupId,
      installmentNumber: part.number,
      installmentCount: installments,
    })),
  );
}

/**
 * Cria ou atualiza lançamentos vindos de outro sistema, identificados por origem e externalId.
 * Um único INSERT: ou todos são gravados, ou nenhum. Nunca exclui.
 */
export async function syncTransactions(userId: string, input: z.input<typeof syncTransactionsSchema>) {
  const { source, items } = syncTransactionsSchema.parse(input);

  // Categorias arquivadas são aceitas, para arquivar uma no app não travar a sincronização.
  const owned = await db
    .select({ id: categories.id, type: categories.type })
    .from(categories)
    .where(and(eq(categories.userId, userId), inArray(categories.id, [...new Set(items.map((i) => i.categoryId))])));
  const typeById = new Map(owned.map((category) => [category.id, category.type]));
  const invalid = items.find((item) => typeById.get(item.categoryId) !== item.type);
  if (invalid) throw new UserError(`Categoria inválida no lançamento ${invalid.externalId}.`);

  const synced = ["type", "categoryId", "description", "amountCents", "date"] as const;
  const excluded = (key: (typeof synced)[number]) => sql`excluded.${sql.identifier(transactions[key].name)}`;
  const rows = await db
    .insert(transactions)
    .values(items.map((item) => ({ ...item, userId, externalSource: source })))
    .onConflictDoUpdate({
      target: [transactions.userId, transactions.externalSource, transactions.externalId],
      set: { ...Object.fromEntries(synced.map((key) => [key, excluded(key)])), updatedAt: new Date() },
      // Sem mudança, a linha não é tocada nem devolvida.
      setWhere: sql.join(
        synced.map((key) => sql`${transactions[key]} is distinct from ${excluded(key)}`),
        sql` or `,
      ),
    })
    // xmax = 0 somente em linhas recém-inseridas.
    .returning({ created: sql<boolean>`xmax = 0` });

  const created = rows.filter((row) => row.created).length;
  return { created, updated: rows.length - created, unchanged: items.length - rows.length };
}

/** Altera somente o lançamento (ou a parcela) informado. */
export async function updateTransaction(
  userId: string,
  id: string,
  input: z.input<typeof updateTransactionSchema>,
) {
  const data = updateTransactionSchema.parse(input);
  const current = await findOwned(userId, id);
  if (current.installmentGroupId && data.type !== "expense") {
    throw new UserError("Uma parcela não pode virar receita.");
  }
  await assertCategory(userId, data.categoryId, data.type, current.categoryId);
  await db
    .update(transactions)
    .set(data)
    .where(and(eq(transactions.id, current.id), eq(transactions.userId, userId)));
}

export async function deleteTransaction(userId: string, id: string, scope: DeleteScope) {
  const current = await findOwned(userId, id);
  const { installmentGroupId, installmentNumber } = current;

  if (scope === "one" || !installmentGroupId || installmentNumber === null) {
    await db.delete(transactions).where(and(eq(transactions.id, current.id), eq(transactions.userId, userId)));
    return;
  }
  await db
    .delete(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.installmentGroupId, installmentGroupId),
        scope === "following" ? gte(transactions.installmentNumber, installmentNumber) : undefined,
      ),
    );
}
