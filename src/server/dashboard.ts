import "server-only";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";
import { monthRange } from "@/lib/dates";

const TOP_CATEGORIES = 5;

export type SpendingSlice = {
  id: string;
  name: string;
  icon: string | null;
  color: string;
  totalCents: number;
};

export async function getMonthSummary(userId: string, month: string) {
  const { start, end } = monthRange(month);
  const total = sql<number>`sum(${transactions.amountCents})`.mapWith(Number);
  const rows = await db
    .select({
      id: categories.id,
      type: transactions.type,
      name: categories.name,
      icon: categories.icon,
      color: categories.color,
      totalCents: total,
    })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.userId, userId), gte(transactions.date, start), lt(transactions.date, end)))
    .groupBy(categories.id, transactions.type)
    .orderBy(desc(total), categories.name);

  const sum = (items: { totalCents: number }[]) => items.reduce((acc, item) => acc + item.totalCents, 0);
  const expenses = rows.filter((row) => row.type === "expense");
  const incomeCents = sum(rows.filter((row) => row.type === "income"));
  const expenseCents = sum(expenses);

  const slices: SpendingSlice[] = expenses
    .slice(0, TOP_CATEGORIES)
    .map(({ id, name, icon, color, totalCents }) => ({ id, name, icon, color, totalCents }));
  const rest = expenses.slice(TOP_CATEGORIES);
  if (rest.length > 0) {
    slices.push({
      id: "rest",
      name: "Demais categorias",
      icon: null,
      color: "#8a938f",
      totalCents: sum(rest),
    });
  }

  return { incomeCents, expenseCents, balanceCents: incomeCents - expenseCents, slices };
}
