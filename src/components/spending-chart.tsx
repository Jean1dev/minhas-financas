"use client";

import { Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatCents } from "@/lib/money";
import type { SpendingSlice } from "@/server/dashboard";
import { CategoryIcon } from "./category-icon";

const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export function SpendingChart({ slices, totalCents }: { slices: SpendingSlice[]; totalCents: number }) {
  const data = slices.map((slice) => ({ ...slice, fill: slice.color }));
  return (
    <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
      {/* A lista ao lado traz os mesmos dados em texto. */}
      <div className="mx-auto h-60 w-full max-w-72" aria-hidden>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 288, height: 240 }}>
          <PieChart accessibilityLayer={false}>
            <Pie
              data={data}
              dataKey="totalCents"
              nameKey="name"
              outerRadius="96%"
              startAngle={90}
              endAngle={-270}
              stroke="var(--surface)"
              strokeWidth={data.length > 1 ? 3 : 0}
              isAnimationActive={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                const slice = payload?.[0]?.payload as SpendingSlice | undefined;
                if (!active || !slice) return null;
                return (
                  <div className="card px-3 py-2 text-sm shadow-lg">
                    <p className="font-semibold">{slice.name}</p>
                    <p className="text-muted tabular-nums">
                      {formatCents(slice.totalCents)} ({percent.format(slice.totalCents / totalCents)})
                    </p>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="grid grid-cols-1 gap-3" data-testid="spending-list">
        {slices.map((slice) => (
          <li key={slice.id} className="flex items-center gap-3">
            <CategoryIcon icon={slice.icon} color={slice.color} />
            <span className="min-w-0 flex-1 truncate font-medium">{slice.name}</span>
            <span className="text-right tabular-nums">
              <span className="block font-semibold">{formatCents(slice.totalCents)}</span>
              <span className="block text-sm text-muted">{percent.format(slice.totalCents / totalCents)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
