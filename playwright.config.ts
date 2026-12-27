import { constants, setPriority } from "node:os";
import { defineConfig } from "@playwright/test";

// On GitHub, a window check that fails tries once more before it counts: a
// slower machine's timing then costs a second try, not a failed run. A real
// fault fails twice and still fails the run; one that passes only the second
// time is reported as flaky, with its trace kept, and is fixed.
const github = Boolean(process.env.CI);

// On a computer somebody works at the checks come second: what they start is
// given the computer when nobody else wants it. They may then take long, so
// they wait long before they call a thing broken; one that is right costs
// nothing by it.
if (!github) setPriority(constants.priority.PRIORITY_BELOW_NORMAL);

export default defineConfig({
  testDir: "tests/window",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: github ? 1 : 0,
  // GitHub gives a private repository's Linux fewer cores than a public one's, and so one window at a
  // time where there two stand side by side: the same number at both, so that green here is green there
  workers: github && process.platform === "linux" ? 2 : undefined,
  reporter: [["list"]],
  outputDir: "test-results",
  use: { trace: github ? "on-first-retry" : "off" },
});
