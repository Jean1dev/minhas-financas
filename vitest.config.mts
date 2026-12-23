import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/server-only.ts"),
    },
  },
  test: { include: ["tests/{unit,integration}/**/*.test.ts"], fileParallelism: false, testTimeout: 15_000, hookTimeout: 30_000 },
});
