/** O histórico fica no schema do app, separado do de outros sistemas que usem o mesmo banco. */
export const migrateOptions = {
  migrationsFolder: "drizzle",
  migrationsSchema: "financas",
  migrationsTable: "migrations",
};
