import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { migrateOptions } from "../src/db/migrate-options";

/** Recria um banco de testes do zero e aplica todas as migrations. */
export async function resetDatabase(url: string) {
  const name = new URL(url).pathname.slice(1);
  if (!/_(test|e2e)$/.test(name)) throw new Error(`Recusado: "${name}" não é um banco de testes.`);

  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const admin = new Client({ connectionString: adminUrl.href });
  await admin.connect();
  await admin.query(`drop database if exists "${name}" with (force)`);
  await admin.query(`create database "${name}"`);
  await admin.end();

  const client = new Client({ connectionString: url });
  await client.connect();
  await migrate(drizzle(client), migrateOptions);
  await client.end();
}
