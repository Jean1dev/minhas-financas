import { resetDatabase } from "../test-db";

resetDatabase(process.env.DATABASE_URL!).catch((error) => {
  console.error(error);
  process.exit(1);
});
