"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  USER_ALREADY_EXISTS: "Já existe uma conta com esse e-mail.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Já existe uma conta com esse e-mail.",
  INVALID_EMAIL: "Informe um e-mail válido.",
  PASSWORD_TOO_SHORT: "A senha precisa ter pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "A senha é longa demais.",
};

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(form: FormData) {
    setError("");
    setPending(true);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    try {
      const result = signup
        ? await authClient.signUp.email({ name: String(form.get("name")).trim(), email, password })
        : await authClient.signIn.email({ email, password });
      if (!result.error) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa proposital
        window.location.assign("/");
        return;
      }
      setError(
        result.error.status === 429
          ? "Muitas tentativas. Aguarde um pouco e tente de novo."
          : (MESSAGES[result.error.code ?? ""] ?? "Não foi possível entrar. Tente novamente."),
      );
    } catch {
      setError("Sem conexão com o servidor. Tente novamente.");
    }
    setPending(false);
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <p className="text-lg font-bold text-brand">Minhas Finanças</p>
        <h1 className="mt-6 mb-6 text-3xl font-bold">{signup ? "Crie sua conta" : "Entre na sua conta"}</h1>
        <form
          method="post"
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(new FormData(event.currentTarget));
          }}
        >
          {signup && (
            <label>
              <span className="label">Nome</span>
              <input className="field" name="name" autoComplete="name" required maxLength={80} pattern=".*\S.*" />
            </label>
          )}
          <label>
            <span className="label">E-mail</span>
            <input className="field" name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            <span className="label">Senha{signup && " (mínimo de 8 caracteres)"}</span>
            <input
              className="field"
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              required
              minLength={signup ? 8 : undefined}
              maxLength={128}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm font-medium text-expense">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary mt-1" disabled={pending}>
            {pending ? "Aguarde…" : signup ? "Criar conta" : "Entrar"}
          </button>
        </form>
        <p className="mt-6 text-muted">
          {signup ? "Já tem conta? " : "Ainda não tem conta? "}
          <Link className="font-semibold text-brand hover:underline" href={signup ? "/login" : "/cadastro"}>
            {signup ? "Entrar" : "Criar conta"}
          </Link>
        </p>
      </div>
    </main>
  );
}
