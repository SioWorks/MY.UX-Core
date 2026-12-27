import path from "node:path";
import { expect, test } from "vitest";
import { shownPath } from "../../src/main/disk/shown";

// Where a home lies, as its menu shows it.

test("from the person's own folder on, and in full anywhere else", () => {
  const user = path.resolve("people", "mira");
  const mine = path.join(user, "Documents", "Mine");
  expect(shownPath(mine, user, "darwin")).toBe(path.join("~", "Documents", "Mine"));
  expect(shownPath(mine, user, "win32")).toBe(mine);
  // beside it, though its name begins the same, and the folder itself
  const other = path.resolve("people", "miranda", "Mine");
  expect(shownPath(other, user, "linux")).toBe(other);
  expect(shownPath(user, user, "linux")).toBe(user);
});
