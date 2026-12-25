import "server-only";
import { z } from "zod";
import { authenticateApiToken } from "./api-tokens";
import { UserError } from "./errors";

const json = (body: unknown, status: number, headers?: HeadersInit) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

const failure = (error: string, status: number, headers?: HeadersInit) => json({ error }, status, headers);

export type ApiResult = { status?: number; body: unknown };

/** Rota da API de integrações. O usuário vem sempre do token, nunca dos dados recebidos. */
export function apiRoute(work: (userId: string, request: Request) => Promise<ApiResult>) {
  return async (request: Request) => {
    try {
      const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
      const userId = token ? await authenticateApiToken(token) : null;
      if (!userId) return failure("Token ausente, inválido, vencido ou revogado.", 401, { "WWW-Authenticate": "Bearer" });

      const { status = 200, body } = await work(userId, request);
      return json(body, status);
    } catch (error) {
      if (error instanceof UserError) return failure(error.message, 422);
      if (error instanceof z.ZodError) {
        const [issue] = error.issues;
        return failure(issue.path.length > 0 ? `${issue.path.join(".")}: ${issue.message}` : issue.message, 422);
      }
      if (error instanceof SyntaxError) return failure("O corpo não é um JSON válido.", 400);
      console.error(error);
      return failure("Erro interno. Tente novamente.", 500);
    }
  };
}
