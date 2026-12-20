import { defineConfig } from "@playwright/test";

// On GitHub, a window check that fails tries once more before it counts: a
// slower machine's timing then costs a second try, not a failed run. A real
// fault fails twice and still fails the run; one that passes only the second
// time is reported as flaky, with its trace kept, and is fixed.
const github = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests/window",
  timeout: 60_000,
  retries: github ? 1 : 0,
  reporter: [["list"]],
  outputDir: "test-results",
  use: { trace: github ? "on-first-retry" : "off" },
});
