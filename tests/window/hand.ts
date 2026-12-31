import { expect, type Locator } from "@playwright/test";
import { settled } from "./launch";

// A HAND that writes over a note, and one that drags a row of the Desk's tree. Playwright's own `dragTo` leaps, and right after a rename
// it sometimes never let go. Likely, not proven: it takes a drag as begun by the first movement the page
// hears of, and the browser tells of one itself when rows move under a resting pointer. A hand moves on,
// and lets go where the line shows.

/**
 * Writes over all that stands in the note, with the keys. Playwright's `fill` chooses the text and puts the
 * new one in as two steps: a mark that is drawn between them takes the choice away, and both texts stand there.
 */
export async function writeOver(note: Locator, words: string): Promise<void> {
  await note.press("ControlOrMeta+a");
  await note.page().keyboard.insertText(words);
}

/** Drags a row and lets it go on another: at its upper edge, its middle or its lower edge. Asked first where the line, or the folder's frame, shows. */
export async function drag(
  tree: Locator,
  from: string,
  to: string,
  where: "over" | "into" | "under",
): Promise<void> {
  const page = tree.page();
  const row = (name: string) => tree.getByRole("button", { name, exact: true });
  // pressed while its panel still glides in, a row is not taken up
  await settled(page);
  const part = { over: 0.12, into: 0.5, under: 0.88 }[where];
  const hold = await row(from).boundingBox();
  const aim = await row(to).boundingBox();
  if (!hold || !aim) throw new Error("a row is not there");
  await page.mouse.move(hold.x + 40, hold.y + hold.height / 2);
  await page.mouse.down();
  await page.mouse.move(hold.x + 46, hold.y + hold.height / 2 + 4, { steps: 3 });
  await expect(tree.locator(".desk-dragged")).toContainText(from);
  await page.mouse.move(aim.x + 60, aim.y + aim.height * part, { steps: 8 });
  const shown = { over: ".desk-before", into: ".desk-drop", under: ".desk-after" }[where];
  // a hand is never quite still, and the browser says where a drag is only while it moves
  let by = 0;
  await expect(async () => {
    by = 1 - by;
    await page.mouse.move(aim.x + 60 + by, aim.y + aim.height * part);
    await expect(tree.locator(shown)).toContainText(to, { timeout: 100 });
  }).toPass();
  await page.mouse.up();
  await expect(tree.locator(".desk-before, .desk-after, .desk-drop")).toHaveCount(0);
}
