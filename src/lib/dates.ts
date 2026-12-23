/** Datas trafegam sempre como texto "AAAA-MM-DD", sem fuso, para nunca mudarem de dia. */

const pad = (n: number) => String(n).padStart(2, "0");

export function todayInBrazil(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidDate(date: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const [year, month, day] = m.slice(1).map(Number);
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

/** Soma meses; se o dia não existir no mês de destino, usa o último dia dele. */
export function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${y}-${pad(m)}-${pad(Math.min(day, daysInMonth(y, m)))}`;
}

/** Mês no formato "AAAA-MM"; qualquer valor inválido vira o mês atual. */
export function parseMonth(value: unknown, today = todayInBrazil()) {
  return typeof value === "string" && isValidDate(`${value}-01`) ? value : today.slice(0, 7);
}

export function shiftMonth(month: string, delta: number) {
  return addMonths(`${month}-01`, delta).slice(0, 7);
}

/** Intervalo [início, fim) do mês. */
export function monthRange(month: string) {
  return { start: `${month}-01`, end: addMonths(`${month}-01`, 1) };
}

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

export function formatMonth(month: string) {
  const text = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    utc(`${month}-01`),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDay(date: string) {
  const text = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(utc(date));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatShortDate(date: string) {
  return date.split("-").reverse().join("/");
}
