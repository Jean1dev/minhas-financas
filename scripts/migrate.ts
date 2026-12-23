import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { migrateOptions } from "../src/db/migrate-options";

config({ path: ".env.local", quiet: true });

type DbError = Error & { code?: string; routine?: string; query?: string; cause?: DbError };

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 15_000,
  });
  try {
    await client.connect();
    await migrate(drizzle(client), migrateOptions);
    console.log("Migrations aplicadas.");
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((error: DbError) => {
  // Os logs do repositório são públicos: a mensagem original pode trazer usuário, banco ou servidor.
  const cause = error.cause ?? error;
  console.error(`Falha nas migrations. Código: ${cause.code ?? cause.name} (${cause.routine ?? "sem rotina"})`);
  if (error.query) console.error(`Comando: ${error.query.trim()}`);
  process.exit(1);
});
