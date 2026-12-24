import { defineConfig } from "vitest/config";
import { coverage } from "../../scripts/lib/vitest-coverage.mjs";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  esbuild: {
    jsx: "automatic",
    jsxImportSource: "react",
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    globals: true,
    css: true,
    reporters: process.env.GITHUB_ACTIONS === "true" ? ["default", "github-actions"] : ["default"],
    include: ["tests/unit/**/*.{test,spec}.{js,ts,tsx}"],
    exclude: [
      "node_modules/",
      "tests/e2e/",
      "**/*.d.ts",
      "**/*.config.*",
      "**/coverage/**",
      ".next/",
      "dist/",
      "build/",
    ],
    coverage,
  },
});
