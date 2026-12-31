import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useDay, useGreeting, useMinute } from "../../src/renderer/src/bar/clock";
import { mount } from "./drawn";

// THE CLOCK in the bar and in the greeting: always right, and nothing drawn anew while it says the same.

vi.mock("react", () => import("./drawn"));

const HOUR = 60 * 60 * 1000;
/** A day is thousands of steps, and one that ran out of time would go on into the next test. */
const LONG = { timeout: 40_000 };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 24, 0, 0, 5));
});
afterEach(() => void vi.useRealTimers());

/** What it says through a whole day and into the next, each time it is drawn. */
async function said(use: () => string): Promise<string[]> {
  const all: string[] = [];
  mount(() => all.push(use()));
  await vi.advanceTimersByTimeAsync(24 * HOUR);
  vi.clearAllTimers();
  return all;
}

test("the greeting is drawn when it is another one", LONG, async () => {
  const [evening, morning, afternoon] = ["Good evening", "Good morning", "Good afternoon"];
  expect(await said(useGreeting)).toEqual([evening, morning, afternoon, evening]);
});

test("the day once, at midnight, and the time once a minute", LONG, async () => {
  const days = await said(useDay);
  expect(days).toEqual([
    new Date(2026, 11, 24).toDateString(),
    new Date(2026, 11, 25).toDateString(),
  ]);
  vi.setSystemTime(new Date(2026, 11, 24, 0, 0, 5));
  const minutes = await said(useMinute);
  expect(minutes).toHaveLength(24 * 60 + 1);
  expect(new Set(minutes).size).toBe(minutes.length);
});
