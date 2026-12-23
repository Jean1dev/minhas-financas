"use client";

import { Plus } from "lucide-react";
import { useState, useTransition } from "react";
import type { EntryType } from "@/db/schema";
import { ICON_NAMES, type IconName } from "@/lib/icon-names";
import {
  createCategoryAction,
  setCategoryArchivedAction,
  updateCategoryAction,
  type ActionResult,
} from "@/server/actions";
import type { CategoryItem } from "@/server/categories";
import { CategoryIcon, ICONS } from "./category-icon";
import { Sheet } from "./sheet";
import { TypeToggle } from "./type-toggle";

const COLORS = [
  "#ff6b6b", "#ff8258", "#ffbe57", "#b8e64c", "#24b38a", "#2ee8b3",
  "#51bcff", "#446ff5", "#6470ba", "#c671e4", "#e274a8", "#787878",
];

export function CategoryManager({ categories }: { categories: CategoryItem[] }) {
  const [type, setType] = useState<EntryType>("expense");
  const [editing, setEditing] = useState<CategoryItem | "new" | null>(null);
  const ofType = categories.filter((c) => c.type === type);
  const archived = ofType.filter((c) => c.archived);

  const list = (items: CategoryItem[]) => (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.map((category) => (
        <li key={category.id}>
          <button
            type="button"
            className="card flex w-full items-center gap-3 px-3 py-2.5 text-left font-medium hover:bg-sunken"
            onClick={() => setEditing(category)}
          >
            <CategoryIcon icon={category.icon} color={category.color} />
            <span className="truncate">{category.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Categorias</h1>
        <button type="button" className="btn-quiet h-11" onClick={() => setEditing("new")}>
          <Plus size={18} aria-hidden /> Nova categoria
        </button>
      </div>
      <div className="mb-5 max-w-sm">
        <TypeToggle value={type} onChange={setType} />
      </div>
      {list(ofType.filter((c) => !c.archived))}
      {archived.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold text-muted">Arquivadas</h2>
          {list(archived)}
        </section>
      )}
      {editing && (
        <CategoryForm
          type={type}
          category={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function CategoryForm({
  type,
  category,
  onClose,
}: {
  type: EntryType;
  category?: CategoryItem;
  onClose: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState<IconName>((category?.icon as IconName) ?? "tag");
  const [color, setColor] = useState(category?.color ?? COLORS[0]);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const colors = COLORS.includes(color) ? COLORS : [color, ...COLORS.slice(0, -1)];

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

  const newTitle = type === "expense" ? "Nova categoria de despesa" : "Nova categoria de receita";
  return (
    <Sheet title={category ? "Editar categoria" : newTitle} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit(() =>
            category
              ? updateCategoryAction(category.id, { name, icon, color })
              : createCategoryAction({ type, name, icon, color }),
          );
        }}
      >
        <div className="flex items-end gap-3">
          <span className="mb-1">
            <CategoryIcon icon={icon} color={color} />
          </span>
          <label className="flex-1">
            <span className="label">Nome</span>
            <input
              className="field"
              required
              maxLength={40}
              autoComplete="off"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        </div>

        <fieldset>
          <legend className="label">Cor</legend>
          <div className="grid grid-cols-6 gap-2">
            {colors.map((option) => (
              <button
                key={option}
                type="button"
                aria-label={`Cor ${option}`}
                aria-pressed={option === color}
                onClick={() => setColor(option)}
                className="h-10 rounded-xl aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2 aria-pressed:ring-offset-surface"
                style={{ background: option }}
              />
            ))}
          </div>
          <label className="mt-3 flex items-center gap-3 text-sm text-muted">
            <input
              type="color"
              className="h-10 w-14 rounded-lg bg-transparent"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
            Outra cor
          </label>
        </fieldset>

        <fieldset>
          <legend className="label">Ícone</legend>
          <div className="grid max-h-48 grid-cols-6 gap-1 overflow-y-auto rounded-xl bg-sunken p-1.5">
            {ICON_NAMES.map((option) => {
              const Icon = ICONS[option];
              return (
                <button
                  key={option}
                  type="button"
                  aria-label={`Ícone ${option}`}
                  aria-pressed={option === icon}
                  onClick={() => setIcon(option)}
                  className="flex h-11 items-center justify-center rounded-lg -outline-offset-2 hover:bg-surface aria-pressed:bg-brand aria-pressed:text-brand-ink"
                >
                  <Icon size={20} />
                </button>
              );
            })}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="text-sm font-medium text-expense">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          {category && (
            <button
              type="button"
              className="btn-quiet"
              disabled={pending}
              onClick={() => submit(() => setCategoryArchivedAction(category.id, !category.archived))}
            >
              {category.archived ? "Reativar" : "Arquivar"}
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
