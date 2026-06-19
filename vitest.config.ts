import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./ui/test-setup.ts"],
    include: ["ui/**/*.test.{ts,tsx}"],
    // Strato packages are ESM — inline them so vitest transforms them.
    server: { deps: { inline: [/@dynatrace/] } },
  },
});
