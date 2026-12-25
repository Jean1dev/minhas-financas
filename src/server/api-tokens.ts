import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { apiTokens } from "@/db/schema";
import { TOKEN_VALIDITY_DAYS } from "@/lib/token-validity";
import { UserError } from "./errors";

const TOKEN_PREFIX = "mf_";
const DAY_MS = 24 * 60 * 60 * 1000;

export const createApiTokenSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome.").max(40, "Use até 40 caracteres no nome."),
  /** Nulo: sem validade. */
  validityDays: z.union(
    TOKEN_VALIDITY_DAYS.map((days) => z.literal(days)),
    "Escolha a validade.",
  ),
});

// O token tem 256 bits aleatórios, então um hash simples já impede descobri-lo a partir do banco.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Devolve o token em texto puro. É a única vez em que ele existe fora de quem o criou. */
export async function createApiToken(userId: string, input: z.input<typeof createApiTokenSchema>) {
  const { name, validityDays } = createApiTokenSchema.parse(input);
  const token = TOKEN_PREFIX + randomBytes(32).toString("base64url");
  await db.insert(apiTokens).values({
    userId,
    name,
    tokenHash: hashToken(token),
    hint: token.slice(-4),
    expiresAt: validityDays === null ? null : new Date(Date.now() + validityDays * DAY_MS),
  });
  return token;
}

export async function listApiTokens(userId: string) {
  const rows = await db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      hint: apiTokens.hint,
      expiresAt: apiTokens.expiresAt,
      lastUsedAt: apiTokens.lastUsedAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .where(eq(apiTokens.userId, userId))
    .orderBy(desc(apiTokens.createdAt));
  const now = new Date();
  return rows.map((row) => ({ ...row, expired: row.expiresAt !== null && row.expiresAt <= now }));
}

export type ApiTokenItem = Awaited<ReturnType<typeof listApiTokens>>[number];

export async function revokeApiToken(userId: string, id: string) {
  const rows = await db
    .delete(apiTokens)
    .where(and(eq(apiTokens.id, z.uuid().parse(id)), eq(apiTokens.userId, userId)))
    .returning({ id: apiTokens.id });
  if (rows.length === 0) throw new UserError("Token não encontrado.");
}

/** Devolve o dono do token, ou null se ele não existir, tiver sido revogado ou estiver vencido. */
export async function authenticateApiToken(token: string) {
  const now = new Date();
  const [row] = await db
    .update(apiTokens)
    .set({ lastUsedAt: now })
    .where(
      and(
        eq(apiTokens.tokenHash, hashToken(token)),
        or(isNull(apiTokens.expiresAt), gt(apiTokens.expiresAt, now)),
      ),
    )
    .returning({ userId: apiTokens.userId });
  return row?.userId ?? null;
}
