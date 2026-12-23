const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** R$ 10 milhões por lançamento. */
export const MAX_AMOUNT_CENTS = 1_000_000_000;

export function formatCents(cents: number) {
  return brl.format(cents / 100);
}

/** Campo de valor em estilo "maquininha": só os dígitos contam e os dois últimos são centavos. */
export function parseMoneyInput(text: string) {
  const cents = Number(text.replace(/\D/g, ""));
  return Math.min(cents, MAX_AMOUNT_CENTS);
}
