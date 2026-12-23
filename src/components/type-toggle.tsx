import type { EntryType } from "@/db/schema";

const OPTIONS = [
  { value: "expense", text: "Despesa", active: "text-expense" },
  { value: "income", text: "Receita", active: "text-income" },
] as const;

export function TypeToggle({
  value,
  onChange,
  disabled,
}: {
  value: EntryType;
  onChange: (type: EntryType) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label="Tipo" className="grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`h-10 rounded-lg font-semibold ${
            value === option.value ? `bg-surface shadow-sm ${option.active}` : "text-muted disabled:opacity-50"
          }`}
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}
