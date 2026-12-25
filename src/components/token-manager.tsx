"use client";

import { Check, Copy, KeyRound, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { formatShortDate, todayInBrazil } from "@/lib/dates";
import { TOKEN_VALIDITY_DAYS, type TokenValidityDays } from "@/lib/token-validity";
import { createApiTokenAction, revokeApiTokenAction } from "@/server/actions";
import type { ApiTokenItem } from "@/server/api-tokens";
import { Sheet } from "./sheet";

const OFFLINE = "Sem conexão com o servidor. Tente novamente.";

const validityText = (days: TokenValidityDays) =>
  days === null ? "Sem validade" : days === 365 ? "1 ano" : `${days} dias`;

// O fuso fixo mantém o mesmo texto no servidor e no navegador.
const day = (date: Date) => formatShortDate(todayInBrazil(date));

export function TokenManager({ tokens }: { tokens: ApiTokenItem[] }) {
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<ApiTokenItem | null>(null);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Integrações</h1>
        <button type="button" className="btn-quiet h-11" onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden /> Novo token
        </button>
      </div>
      <p className="mb-5 text-muted">
        Um token permite que outro sistema leia e grave seus lançamentos e categorias. Crie um para cada integração e
        revogue os que não usar.
      </p>

      {tokens.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="font-semibold">Nenhum token criado</p>
          <p className="mt-1 text-muted">Crie um token para conectar outro sistema à sua conta.</p>
        </div>
      ) : (
        <ul className="card divide-y divide-line">
          {tokens.map((token) => (
            <li key={token.id} className="flex items-center gap-3 px-4 py-3">
              <KeyRound size={20} className="shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{token.name}</p>
                <p className="text-sm text-muted">Final {token.hint}</p>
                <p className="text-sm text-muted">
                  Criado em {day(token.createdAt)} ·{" "}
                  {token.lastUsedAt ? `Último uso em ${day(token.lastUsedAt)}` : "Nunca usado"}
                </p>
                <p className={`text-sm ${token.expired ? "font-medium text-expense" : "text-muted"}`}>
                  {token.expiresAt
                    ? `${token.expired ? "Venceu" : "Vence"} em ${day(token.expiresAt)}`
                    : validityText(null)}
                </p>
              </div>
              <button
                type="button"
                className="btn-quiet h-11 px-4"
                aria-label={`Revogar ${token.name}`}
                onClick={() => setRevoking(token)}
              >
                Revogar
              </button>
            </li>
          ))}
        </ul>
      )}

      {creating && <TokenForm onClose={() => setCreating(false)} />}
      {revoking && <RevokeSheet token={revoking} onClose={() => setRevoking(null)} />}
    </>
  );
}

function ErrorText({ children }: { children: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm font-medium text-expense">
      {children}
    </p>
  );
}

function TokenForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [validity, setValidity] = useState<TokenValidityDays>(90);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (token) return <CreatedToken token={token} onClose={onClose} />;

  return (
    <Sheet title="Novo token" onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          startTransition(async () => {
            try {
              const result = await createApiTokenAction({ name, validityDays: validity });
              if (result.ok) setToken(result.data);
              else setError(result.error);
            } catch {
              setError(OFFLINE);
            }
          });
        }}
      >
        <label>
          <span className="label">Nome</span>
          <input
            className="field"
            required
            maxLength={40}
            autoComplete="off"
            placeholder="Ex.: Bot do Discord"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          <span className="label">Validade</span>
          <select
            className="field"
            value={String(validity)}
            onChange={(event) =>
              setValidity(TOKEN_VALIDITY_DAYS.find((days) => String(days) === event.target.value) ?? null)
            }
          >
            {TOKEN_VALIDITY_DAYS.map((days) => (
              <option key={String(days)} value={String(days)}>
                {validityText(days)}
              </option>
            ))}
          </select>
        </label>
        <ErrorText>{error}</ErrorText>
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Criando…" : "Criar token"}
        </button>
      </form>
    </Sheet>
  );
}

function CreatedToken({ token, onClose }: { token: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(token);
      setError("");
      setCopied(true);
    } catch {
      setError("Não foi possível copiar. Selecione o token e copie manualmente.");
    }
  }

  return (
    <Sheet title="Token criado" onClose={onClose}>
      <div className="grid gap-4">
        <p>Copie e guarde agora: por segurança, ele não será exibido de novo.</p>
        <code data-testid="new-token" className="rounded-xl bg-sunken p-3.5 text-sm break-all select-all">
          {token}
        </code>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-3">
          <button type="button" className="btn-quiet flex-1" onClick={copy}>
            {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
            {copied ? "Copiado" : "Copiar"}
          </button>
          <button type="button" className="btn-primary flex-1" onClick={onClose}>
            Concluir
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function RevokeSheet({ token, onClose }: { token: ApiTokenItem; onClose: () => void }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function revoke() {
    setError("");
    startTransition(async () => {
      try {
        const result = await revokeApiTokenAction(token.id);
        if (result.ok) onClose();
        else setError(result.error);
      } catch {
        setError(OFFLINE);
      }
    });
  }

  return (
    <Sheet title="Revogar token" onClose={onClose}>
      <div className="grid gap-4">
        <p className="break-words">
          O sistema que usa <strong>{token.name}</strong> perde o acesso na hora. Não dá para desfazer.
        </p>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-3">
          <button type="button" className="btn-quiet flex-1" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn-danger flex-1" disabled={pending} onClick={revoke}>
            {pending ? "Revogando…" : "Revogar"}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
