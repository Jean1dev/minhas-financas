import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/** Schema próprio: o banco pode ser compartilhado com outros sistemas. */
export const financas = pgSchema("financas");

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ---------- Autenticação (tabelas do Better Auth) ---------- */

export const user = financas.table("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = financas.table(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = financas.table(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = financas.table(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const rateLimit = financas.table("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ---------- Integrações ---------- */

export const apiTokens = financas.table(
  "api_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // Somente o hash é guardado: o token não pode ser recuperado do banco.
    tokenHash: text("token_hash").notNull().unique(),
    /** Últimos caracteres do token, para a pessoa reconhecê-lo na lista. */
    hint: text("hint").notNull(),
    /** Nulo: sem validade. */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("api_tokens_user_id_idx").on(t.userId)],
);

/* ---------- Finanças ---------- */

export const entryType = financas.enum("entry_type", ["expense", "income"]);

export const categories = financas.table(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: entryType("type").notNull(),
    name: text("name").notNull(),
    icon: text("icon").notNull(),
    color: text("color").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("categories_user_id_idx").on(t.userId),
    // Alvo da chave estrangeira composta de transactions.
    unique("categories_id_user_type_unique").on(t.id, t.userId, t.type),
  ],
);

export const transactions = financas.table(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").notNull(),
    type: entryType("type").notNull(),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    installmentGroupId: uuid("installment_group_id"),
    installmentNumber: integer("installment_number"),
    installmentCount: integer("installment_count"),
    /** Origem e identificador do lançamento em outro sistema, para sincronizar sem duplicar. */
    externalSource: text("external_source"),
    externalId: text("external_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("transactions_user_date_idx").on(t.userId, t.date),
    index("transactions_installment_group_idx").on(t.installmentGroupId),
    unique("transactions_external_unique").on(t.userId, t.externalSource, t.externalId),
    // O banco garante que a categoria é do mesmo usuário e do mesmo tipo.
    foreignKey({
      name: "transactions_category_owner_type_fk",
      columns: [t.categoryId, t.userId, t.type],
      foreignColumns: [categories.id, categories.userId, categories.type],
    }),
    check("transactions_amount_positive", sql`${t.amountCents} > 0`),
    check("transactions_external_valid", sql`(${t.externalSource} is null) = (${t.externalId} is null)`),
    check(
      "transactions_installments_valid",
      sql`(${t.installmentGroupId} is null and ${t.installmentNumber} is null and ${t.installmentCount} is null)
        or (${t.type} = 'expense' and ${t.installmentGroupId} is not null and ${t.installmentNumber} is not null
          and ${t.installmentCount} is not null and ${t.installmentCount} >= 2
          and ${t.installmentNumber} between 1 and ${t.installmentCount})`,
    ),
  ],
);

export type EntryType = (typeof entryType.enumValues)[number];
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
