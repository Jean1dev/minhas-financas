"use client";

import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import type { CategoryItem } from "@/server/categories";
import type { TransactionItem } from "@/server/transactions";
import { CategoryIcon } from "./category-icon";
import { TransactionForm } from "./transaction-form";

export function TransactionList({ items, categories }: { items: TransactionItem[]; categories: CategoryItem[] }) {
  const [editing, setEditing] = useState<TransactionItem | null>(null);
  const days = new Map<string, TransactionItem[]>();
  for (const item of items) days.set(item.date, [...(days.get(item.date) ?? []), item]);

  if (items.length === 0) {
    return (
      <div className="card px-6 py-12 text-center">
        <p className="font-semibold">Nenhum lançamento neste mês</p>
        <p className="mt-1 text-muted">Use o botão + para adicionar uma receita ou despesa.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      {[...days].map(([date, dayItems]) => (
        <section key={date}>
          <h2 className="mb-2 text-sm font-semibold text-muted">{formatDay(date)}</h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {dayItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-4 py-3 text-left -outline-offset-2 hover:bg-sunken"
                  onClick={() => setEditing(item)}
                >
                  <CategoryIcon icon={item.categoryIcon} color={item.categoryColor} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.description}</span>
                    <span className="block truncate text-sm text-muted">
                      {item.categoryName}
                      {item.installmentCount && ` · ${item.installmentNumber}/${item.installmentCount}`}
                    </span>
                  </span>
                  <span
                    className={`font-semibold whitespace-nowrap tabular-nums ${
                      item.type === "expense" ? "text-expense" : "text-income"
                    }`}
                  >
                    {item.type === "expense" ? "−" : "+"} {formatCents(item.amountCents)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {editing && (
        <TransactionForm
          key={editing.id}
          transaction={editing}
          categories={categories}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
