import { isValidDate, todayInBrazil } from "@/lib/dates";
import { apiRoute } from "@/server/api";
import { UserError } from "@/server/errors";
import { listTransactions, syncTransactions } from "@/server/transactions";

export const GET = apiRoute(async (userId, request) => {
  const month = new URL(request.url).searchParams.get("month") ?? todayInBrazil().slice(0, 7);
  if (!isValidDate(`${month}-01`)) throw new UserError("month: use o formato AAAA-MM.");
  return { body: { month, transactions: await listTransactions(userId, month) } };
});

// A validação completa acontece em syncTransactions.
export const PUT = apiRoute(async (userId, request) => ({ body: await syncTransactions(userId, await request.json()) }));
