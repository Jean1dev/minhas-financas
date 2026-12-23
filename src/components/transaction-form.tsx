"use client";

import { useState, useTransition } from "react";
import type { EntryType } from "@/db/schema";
import { formatShortDate, isValidDate, todayInBrazil } from "@/lib/dates";
import { buildInstallments, MAX_INSTALLMENTS } from "@/lib/installments";
import { formatCents, parseMoneyInput } from "@/lib/money";
import { createTransactionAction, deleteTransactionAction, updateTransactionAction } from "@/server/actions";
import type { ActionResult } from "@/server/actions";
import type { CategoryItem } from "@/server/categories";
import type { DeleteScope, TransactionItem } from "@/server/transactions";
import { Sheet } from "./sheet";
import { TypeToggle } from "./type-toggle";

export function TransactionForm({
  categories,
  transaction,
  onClose,
}: {
  categories: CategoryItem[];
  transaction?: TransactionItem;
  onClose: () => void;
}) {
  const isInstallment = Boolean(transaction?.installmentCount);
  const [type, setType] = useState<EntryType>(transaction?.type ?? "expense");
  const [amountCents, setAmountCents] = useState(transaction?.amountCents ?? 0);
  const [description, setDescription] = useState(transaction?.description ?? "");
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? "");
  const [date, setDate] = useState(() => transaction?.date ?? todayInBrazil());
  const [split, setSplit] = useState(false);
  const [countText, setCountText] = useState("2");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const options = categories.filter(
    (c) => c.type === type && (!c.archived || c.id === transaction?.categoryId),
  );
  const splitting = !transaction && type === "expense" && split;
  const count = Number(countText);
  const validCount = Number.isInteger(count) && count >= 2 && count <= MAX_INSTALLMENTS;
  const parts =
    splitting && validCount && amountCents >= count && isValidDate(date)
      ? buildInstallments(amountCents, count, date)
      : [];

  function submit(work: () => Promise<ActionResult>) {
    setError("");
    startTransition(async () => {
      try {
        const result = await work();
        if (result.ok) onClose();
        else setError(result.error);
      } catch {
        setError("Sem conexão com o servidor. Tente novamente.");
      }
    });
  }

  function save() {
    if (amountCents === 0) return setError("Informe um valor maior que zero.");
    if (splitting && !validCount) return setError(`Informe de 2 a ${MAX_INSTALLMENTS} parcelas.`);
    const input = { type, amountCents, description, categoryId, date };
    submit(() =>
      transaction
        ? updateTransactionAction(transaction.id, input)
        : createTransactionAction({ ...input, installments: splitting ? count : 1 }),
    );
  }

  const errorMessage = error && (
    <p role="alert" className="text-sm font-medium text-expense">
      {error}
    </p>
  );

  if (transaction && confirmingDelete) {
    const remove = (scope: DeleteScope) => submit(() => deleteTransactionAction(transaction.id, scope));
    return (
      <Sheet title="Excluir lançamento" onClose={onClose}>
        <div className="grid gap-3">
          <p className="text-muted">
            {isInstallment
              ? `“${transaction.description}” é a parcela ${transaction.installmentNumber} de ${transaction.installmentCount}. O que você quer excluir?`
              : `“${transaction.description}” será excluído. Não dá para desfazer.`}
          </p>
          {errorMessage}
          <button type="button" className="btn-danger" disabled={pending} onClick={() => remove("one")}>
            {isInstallment ? "Só esta parcela" : "Excluir"}
          </button>
          {isInstallment && (
            <>
              <button type="button" className="btn-danger" disabled={pending} onClick={() => remove("following")}>
                Esta e as próximas
              </button>
              <button type="button" className="btn-danger" disabled={pending} onClick={() => remove("all")}>
                Todas as parcelas
              </button>
            </>
          )}
          <button type="button" className="btn-quiet" onClick={() => setConfirmingDelete(false)}>
            Voltar
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={transaction ? "Editar lançamento" : "Novo lançamento"} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <TypeToggle
          value={type}
          disabled={isInstallment}
          onChange={(next) => {
            setType(next);
            setCategoryId("");
          }}
        />

        <label>
          <span className="label">{splitting ? "Valor total" : "Valor"}</span>
          <input
            className={`field h-16 text-3xl font-bold tabular-nums ${type === "expense" ? "text-expense" : "text-income"}`}
            inputMode="numeric"
            autoComplete="off"
            autoFocus={!transaction}
            value={formatCents(amountCents)}
            onChange={(event) => setAmountCents(parseMoneyInput(event.target.value))}
          />
        </label>

        <label>
          <span className="label">Descrição</span>
          <input
            className="field"
            required
            maxLength={120}
            autoComplete="off"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0">
            <span className="label">Categoria</span>
            <select
              className="field"
              required
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              <option value="" disabled>
                Escolha
              </option>
              {options.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="label">Data</span>
            <input
              className="field"
              type="date"
              required
              min="2000-01-01"
              max="2100-12-31"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
        </div>

        {isInstallment && (
          <p className="text-sm text-muted">
            Parcela {transaction?.installmentNumber} de {transaction?.installmentCount}. A alteração vale só para ela.
          </p>
        )}

        {!transaction && type === "expense" && (
          <div className="rounded-xl bg-sunken p-3.5">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <label className="flex items-center gap-3 font-medium">
                <input
                  type="checkbox"
                  className="size-5 accent-brand"
                  checked={split}
                  onChange={(event) => setSplit(event.target.checked)}
                />
                Parcelar
              </label>
              {split && (
                <label className="flex items-center gap-2 text-muted">
                  <input
                    className="field h-11 w-20 text-center"
                    inputMode="numeric"
                    aria-label="Número de parcelas"
                    value={countText}
                    onChange={(event) => setCountText(event.target.value.replace(/\D/g, "").slice(0, 3))}
                  />
                  vezes
                </label>
              )}
            </div>
            {parts.length > 0 && (
              <p className="mt-2 text-sm text-muted" data-testid="installment-preview">
                {parts[0].amountCents === parts[parts.length - 1].amountCents
                  ? `${count}x de ${formatCents(parts[0].amountCents)}`
                  : `${count}x: a primeira de ${formatCents(parts[0].amountCents)} e a última de ${formatCents(parts[parts.length - 1].amountCents)}`}
                , de {formatShortDate(parts[0].date)} a {formatShortDate(parts[parts.length - 1].date)}
              </p>
            )}
          </div>
        )}

        {errorMessage}

        <div className="flex gap-3">
          {transaction && (
            <button type="button" className="btn-danger" disabled={pending} onClick={() => setConfirmingDelete(true)}>
              Excluir
            </button>
          )}
          <button type="submit" className="btn-primary flex-1" disabled={pending}>
            {pending ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
