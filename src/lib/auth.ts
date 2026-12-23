import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { ensureDefaultCategories } from "@/server/categories";

export const auth = betterAuth({
  appName: "Minhas Finanças",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    // No banco, para valer entre instâncias do servidor.
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 3600, max: 10 },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            await ensureDefaultCategories(user.id);
          } catch (error) {
            // listCategories tenta de novo no primeiro acesso.
            console.error("Falha ao criar as categorias padrão", error);
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});
