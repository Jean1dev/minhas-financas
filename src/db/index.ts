import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Reaproveita o pool entre recarregamentos do servidor de desenvolvimento.
const globalForDb = globalThis as unknown as { pool?: Pool };

const pool =
  globalForDb.pool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

// Sem este tratamento, a queda de uma conexão ociosa derrubaria o servidor.
if (!globalForDb.pool) pool.on("error", (error) => console.error("Conexão com o banco perdida", error));

if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
export { pool };
