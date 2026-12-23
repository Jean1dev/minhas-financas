import { addMonths } from "./dates";

export const MAX_INSTALLMENTS = 120;

/** Divide o total em parcelas; os centavos que sobram vão para as primeiras. */
export function splitAmount(totalCents: number, count: number) {
  const base = Math.floor(totalCents / count);
  const remainder = totalCents % count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}

export function buildInstallments(totalCents: number, count: number, firstDate: string) {
  return splitAmount(totalCents, count).map((amountCents, i) => ({
    number: i + 1,
    amountCents,
    // Sempre a partir da data original: 31/01, 28/02, 31/03.
    date: addMonths(firstDate, i),
  }));
}
