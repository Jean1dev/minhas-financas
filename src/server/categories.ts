import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { categories, type EntryType } from "@/db/schema";
import { DEFAULT_CATEGORIES } from "@/lib/default-categories";
import { ICON_NAMES } from "@/lib/icon-names";
import { UserError } from "./errors";

const categoryFields = {
  name: z.string().trim().min(1, "Informe o nome.").max(40, "Use até 40 caracteres no nome."),
  icon: z.enum(ICON_NAMES, "Escolha um ícone."),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Escolha uma cor."),
};
export const createCategorySchema = z.object({ ...categoryFields, type: z.enum(["expense", "income"]) });
export const updateCategorySchema = z.object(categoryFields);

/** Evita duplicar se duas requisições chegarem juntas. */
async function lockCategories(tx: Pick<typeof db, "execute">, userId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
}

const categoryColumns = {
  id: categories.id,
  type: categories.type,
  name: categories.name,
  icon: categories.icon,
  color: categories.color,
  archived: sql<boolean>`${categories.archivedAt} is not null`,
};

/** Copia as categorias padrão, somente se o usuário ainda não tiver nenhuma. */
export async function ensureDefaultCategories(userId: string) {
  await db.transaction(async (tx) => {
    await lockCategories(tx, userId);
    const existing = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.userId, userId))
      .limit(1);
    if (existing.length > 0) return;

    const rows = (["expense", "income"] as EntryType[]).flatMap((type) =>
      DEFAULT_CATEGORIES[type].map((category) => ({ ...category, type, userId })),
    );
    await tx.insert(categories).values(rows);
  });
}

function selectCategories(userId: string) {
  return db
    .select(categoryColumns)
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(sql`lower(${categories.name})`));
}

export type CategoryItem = Awaited<ReturnType<typeof selectCategories>>[number];

/** Todas as categorias do usuário, inclusive as arquivadas. */
export async function listCategories(userId: string) {
  const rows = await selectCategories(userId);
  if (rows.length > 0) return rows;
  await ensureDefaultCategories(userId);
  return selectCategories(userId);
}

export async function createCategory(userId: string, input: z.input<typeof createCategorySchema>) {
  const data = createCategorySchema.parse(input);
  const [row] = await db.insert(categories).values({ ...data, userId }).returning({ id: categories.id });
  return row.id;
}

/** Para integrações: devolve a categoria de mesmo tipo e nome, inclusive arquivada, ou cria uma. */
export async function findOrCreateCategory(userId: string, input: z.input<typeof createCategorySchema>) {
  const data = createCategorySchema.parse(input);
  await ensureDefaultCategories(userId);
  return db.transaction(async (tx) => {
    await lockCategories(tx, userId);
    const [existing] = await tx
      .select(categoryColumns)
      .from(categories)
      .where(
        and(
          eq(categories.userId, userId),
          eq(categories.type, data.type),
          sql`lower(${categories.name}) = lower(${data.name})`,
        ),
      )
      .orderBy(sql`${categories.archivedAt} is not null`, asc(categories.createdAt))
      .limit(1);
    if (existing) return { category: existing, created: false };

    const [category] = await tx
      .insert(categories)
      .values({ ...data, userId })
      .returning(categoryColumns);
    return { category, created: true };
  });
}

async function updateOwned(userId: string, id: string, values: Partial<typeof categories.$inferInsert>) {
  const rows = await db
    .update(categories)
    .set(values)
    .where(and(eq(categories.id, z.uuid().parse(id)), eq(categories.userId, userId)))
    .returning({ id: categories.id });
  if (rows.length === 0) throw new UserError("Categoria não encontrada.");
}

export async function updateCategory(userId: string, id: string, input: z.input<typeof updateCategorySchema>) {
  await updateOwned(userId, id, updateCategorySchema.parse(input));
}

export async function setCategoryArchived(userId: string, id: string, archived: boolean) {
  await updateOwned(userId, id, { archivedAt: archived ? new Date() : null });
}
