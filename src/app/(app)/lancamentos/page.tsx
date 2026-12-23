import type { Metadata } from "next";
import { MonthNav } from "@/components/month-nav";
import { TransactionList } from "@/components/transaction-list";
import { parseMonth } from "@/lib/dates";
import { listCategories } from "@/server/categories";
import { requireUser } from "@/server/session";
import { listTransactions } from "@/server/transactions";

export const metadata: Metadata = { title: "Lançamentos" };

export default async function TransactionsPage({ searchParams }: PageProps<"/lancamentos">) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).mes);
  const [items, categories] = await Promise.all([listTransactions(user.id, month), listCategories(user.id)]);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Lançamentos</h1>
        <MonthNav path="/lancamentos" month={month} />
      </div>
      <TransactionList items={items} categories={categories} />
    </>
  );
}
