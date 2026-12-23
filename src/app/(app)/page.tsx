import { MonthNav } from "@/components/month-nav";
import { SpendingChart } from "@/components/spending-chart";
import { parseMonth } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { getMonthSummary } from "@/server/dashboard";
import { requireUser } from "@/server/session";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).mes);
  const { incomeCents, expenseCents, balanceCents, slices } = await getMonthSummary(user.id, month);

  return (
    <>
      <h1 className="sr-only">Resumo do mês</h1>
      <div className="mb-4 flex justify-center md:justify-start">
        <MonthNav path="/" month={month} />
      </div>

      <section className="card mb-5 p-5 md:p-6" aria-label="Resumo mensal">
        <p className="text-sm font-medium text-muted">Saldo do mês</p>
        <p
          data-testid="balance"
          className={`text-4xl font-bold tabular-nums ${balanceCents < 0 ? "text-expense" : ""}`}
        >
          {formatCents(balanceCents)}
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
          <div>
            <dt className="text-sm font-medium text-muted">Receitas</dt>
            <dd data-testid="income" className="text-lg font-bold text-income tabular-nums">
              {formatCents(incomeCents)}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-muted">Despesas</dt>
            <dd data-testid="expense" className="text-lg font-bold text-expense tabular-nums">
              {formatCents(expenseCents)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="card p-5 md:p-6">
        <h2 className="mb-4 text-lg font-bold">Maiores gastos</h2>
        {slices.length > 0 ? (
          <SpendingChart slices={slices} totalCents={expenseCents} />
        ) : (
          <p className="py-8 text-center text-muted">
            Nenhuma despesa neste mês. Quando você lançar uma, ela aparece aqui.
          </p>
        )}
      </section>
    </>
  );
}
