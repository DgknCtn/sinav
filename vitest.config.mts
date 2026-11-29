import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      include: ["lib/**/*.ts"],
      // Supabase istemcisine bağlı servisler uçtan uca testlerle kapsanır
      exclude: ["lib/**/actions.ts", "lib/supabase/**"],
      reporter: ["text-summary", "html"],
    },
  },
});
