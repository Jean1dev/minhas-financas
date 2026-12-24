"use client";

import { ChartPie, List, LogOut, Plug, Plus, Tags } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import type { CategoryItem } from "@/server/categories";
import { TransactionForm } from "./transaction-form";

const LINKS = [
  { href: "/", text: "Início", icon: ChartPie },
  { href: "/lancamentos", text: "Lançamentos", icon: List },
  { href: "/categorias", text: "Categorias", icon: Tags },
  { href: "/integracoes", text: "Integrações", icon: Plug },
];

export function AppShell({
  userName,
  categories,
  children,
}: {
  userName: string;
  categories: CategoryItem[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [creating, setCreating] = useState(false);

  async function signOut() {
    await authClient.signOut();
    // Recarrega a página para não deixar dados da conta na memória.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa proposital
    window.location.assign("/login");
  }

  const navLink = ({ href, text, icon: Icon }: (typeof LINKS)[number]) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium md:h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base ${
          active ? "text-brand md:bg-sunken" : "text-muted hover:text-ink"
        }`}
      >
        <Icon size={22} aria-hidden />
        {text}
      </Link>
    );
  };

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-line bg-surface p-4 md:flex">
        <p className="mb-5 px-3 pt-2 text-lg font-bold text-brand">Minhas Finanças</p>
        <button type="button" className="btn-primary mb-4" onClick={() => setCreating(true)}>
          <Plus size={20} aria-hidden /> Novo lançamento
        </button>
        <nav className="grid gap-1">{LINKS.map(navLink)}</nav>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 pl-3">
          <span className="truncate text-sm font-medium">{userName}</span>
          <button type="button" className="icon-btn" aria-label="Sair" onClick={signOut}>
            <LogOut size={20} />
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] md:hidden">
          <span className="truncate font-semibold">Olá, {userName.split(" ")[0]}</span>
          <button type="button" className="icon-btn -mr-2" aria-label="Sair" onClick={signOut}>
            <LogOut size={20} />
          </button>
        </header>
        <main className="mx-auto max-w-4xl px-4 pt-2 pb-32 md:px-8 md:py-8">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 grid h-[calc(4.25rem+env(safe-area-inset-bottom))] grid-cols-5 border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)] md:hidden">
        {LINKS.slice(0, 2).map(navLink)}
        <div className="flex items-center justify-center">
          <button
            type="button"
            aria-label="Novo lançamento"
            onClick={() => setCreating(true)}
            className="flex size-13 items-center justify-center rounded-2xl bg-brand text-brand-ink"
          >
            <Plus size={26} />
          </button>
        </div>
        {LINKS.slice(2).map(navLink)}
      </nav>

      {creating && <TransactionForm categories={categories} onClose={() => setCreating(false)} />}
    </div>
  );
}
