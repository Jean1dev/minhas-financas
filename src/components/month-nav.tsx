import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatMonth, shiftMonth, todayInBrazil } from "@/lib/dates";

export function MonthNav({ path, month }: { path: string; month: string }) {
  const current = todayInBrazil().slice(0, 7);
  return (
    <div className="flex items-center gap-1">
      <Link className="icon-btn" aria-label="Mês anterior" href={`${path}?mes=${shiftMonth(month, -1)}`}>
        <ChevronLeft size={22} />
      </Link>
      <span className="min-w-40 text-center font-semibold" data-testid="month">
        {formatMonth(month)}
      </span>
      <Link className="icon-btn" aria-label="Próximo mês" href={`${path}?mes=${shiftMonth(month, 1)}`}>
        <ChevronRight size={22} />
      </Link>
      {month !== current && (
        <Link className="ml-1 text-sm font-semibold text-brand hover:underline" href={path}>
          Hoje
        </Link>
      )}
    </div>
  );
}
