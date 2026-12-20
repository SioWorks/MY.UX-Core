import { defineConfig } from "vitest/config";

// The guards' own tests: quick, no window. The window's check is Playwright's.
export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
  },
});
