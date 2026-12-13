import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` throws outside the React server runtime; tests run engine code directly.
      "server-only": fileURLToPath(new URL("./src/test/empty.ts", import.meta.url)),
    },
  },
  test: {
    // Many tests build dozens of itineraries; with the dev server running, 5 s was not enough (13/12/2026).
    testTimeout: 30_000,
    exclude: ["node_modules/**", ".next/**", ".open-next/**"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
