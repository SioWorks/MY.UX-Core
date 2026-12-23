import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// The guards' own tests: quick, no window. The window's check is Playwright's.
export default defineConfig({
  resolve: { alias: { "@myux/kit": resolve("src/kit/index.ts") } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
  },
});
