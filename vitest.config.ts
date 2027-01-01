import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import type { Reporter } from "vitest/node";

// On GitHub, where a machine may be many times slower than one's own, a test is given longer, and one that
// fails tries once more, as the window's checks do (`playwright.config.ts`): how long something takes there
// tells nothing of MY.UX. A real fault fails twice.
const github = Boolean(process.env.CI);

/** Names the tests that passed only at their second try, and what the first one said: Vitest itself keeps quiet about them. */
const flaky: Reporter = {
  onTestRunEnd(modules) {
    for (const module of modules)
      for (const test of module.children.allTests()) {
        if (!test.diagnostic()?.flaky) continue;
        const said = test.result().errors?.[0]?.message.split("\n")[0] ?? "";
        console.log(`::warning::flaky: ${module.relativeModuleId} > ${test.fullName} (${said})`);
      }
  },
};

// The guards' own tests: quick, no window. The window's check is Playwright's.
export default defineConfig({
  resolve: { alias: { "@myux/kit": resolve("src/kit/index.ts") } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    testTimeout: github ? 30_000 : 5_000,
    // what is set up before a test starts git too, and a computer with other work takes its time
    hookTimeout: github ? 60_000 : 40_000,
    retry: github ? 1 : 0,
    reporters: github ? ["default", flaky] : ["default"],
  },
});
