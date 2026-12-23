import { expect, test } from "vitest";
import { stands } from "../../src/parts/desk/editor/format";

// BOLD AND CURSIVE share the asterisk: which of them stands around the words is counted.

test("cursive never takes bold for itself, nor bold cursive", () => {
  expect(stands("*", "a **", "** b")).toBe(false);
  expect(stands("*", "a *", "* b")).toBe(true);
  expect(stands("*", "a***", "***b")).toBe(true);
  expect(stands("**", "a *", "* b")).toBe(false);
  expect(stands("**", "a **", "** b")).toBe(true);
  expect(stands("~~", "a ~~", "~~ b")).toBe(true);
  expect(stands("`", "a ", " b")).toBe(false);
});
