import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, HEAD, listOf, yearOf } from "../github/answers";
import { madeUpGitHub } from "../github/github";
import { launch, makeHome, settled, sized } from "./launch";
import { fetched, withBeans } from "./on-github";

// THE README'S PICTURES, taken anew for a release and never by hand: a made-up home, a made-up
// GitHub, nothing of anybody's. No check, so it is passed over unless it is asked for:
//   MYUX_PICTURES=1 npx playwright test readme

test.skip(!process.env.MYUX_PICTURES, "takes the README's pictures, when asked to");

const PICTURES = path.join(import.meta.dirname, "..", "..", "docs", "pictures");
let root: string;
test.beforeEach(() => {
  mkdirSync(PICTURES, { recursive: true });
  root = mkdtempSync(path.join(tmpdir(), "my-ux-pictures-"));
});
test.afterEach(() =>
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }),
);

/** The page at the README's size: one point is one dot, so that the file stays small. */
async function taken(page: Page, name: string): Promise<void> {
  await settled(page);
  await page.screenshot({ path: path.join(PICTURES, `${name}.png`), scale: "css" });
}

test("the Desk", async () => {
  const home = path.join(root, "Garden home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  await sized(app, 1440, 860);
  const write = (name: string, text: string) => {
    const full = path.join(home, "brains", name);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
  };
  write(
    "Garden/The south wall.md",
    [
      "# The south wall",
      "",
      "It keeps the warmth of the day, so what needs it most stands here.",
      "",
      "## This year",
      "",
      "- **Runner beans** along the whole wall, sown [two weeks earlier](Beds/Beans.md) than last year",
      "- Two rows, a hand apart",
      "- Water in the *evening*, never at noon",
      "",
      "## What I learned",
      "",
      "> The frost ends sooner here than anywhere else in the garden.",
      "",
      "The rest of the plan is in [Beds and paths](Beds/Beds%20and%20paths.md).",
      "",
    ].join("\n"),
  );
  write(
    "Garden/Beds/Beans.md",
    "# Beans\n\nTwelve kinds. They stand at [the south wall](../The%20south%20wall.md).\n",
  );
  write(
    "Garden/Beds/Beds and paths.md",
    "# Beds and paths\n\nFour beds, and [the south wall](../The%20south%20wall.md).\n",
  );
  write("Garden/Beds/Peas.md", "# Peas\n\nIn the shade.\n");
  write("Garden/Seeds.md", "# Seeds\n\nWhat is left of last year.\n");
  write("Kitchen/Winter soups.md", "# Winter soups\n\nBeans, again.\n");
  write("Ideas/A pond.md", "# A pond\n\nWhere the path bends.\n");
  await page.reload();
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: "Desk" })
    .click();
  await page
    .getByRole("button", { name: /^Garden/ })
    .first()
    .click();
  await page.getByText("The south wall", { exact: true }).first().click();
  await expect(page.getByRole("region", { name: "Note" })).toContainText("Runner beans");
  await taken(page, "desk");
  await app.close();
});

test("GitHub", async () => {
  const github = await madeUpGitHub();
  const check = (name: string, conclusion: string) => ({ name, status: "COMPLETED", conclusion });
  for (const name of ["beans", "garden-notes", "seed-labels"])
    github.put(`garden/${name}`, { "README.md": `# ${name}\n` });
  github.tell(
    "garden/beans",
    answerOf({
      words: "The site about beans",
      home: "https://beans.example",
      requests: 1,
      checks: [check("build", "SUCCESS"), check("test", "SUCCESS")],
      deployments: [{ environment: "Production", commitOid: HEAD, state: "SUCCESS" }],
    }),
  );
  github.tell(
    "garden/garden-notes",
    answerOf({ words: "What grows where, bed by bed", isPrivate: true }),
  );
  github.tell(
    "garden/seed-labels",
    answerOf({
      words: "A label for every seed",
      isPrivate: true,
      overall: "FAILURE",
      checks: [check("build", "SUCCESS"), check("test", "FAILURE")],
    }),
  );
  github.tell("mine", listOf([]));
  // a year like a gardener's: much in spring and autumn, little in winter; the same every time
  let last = 7;
  const chance = () => {
    last = (last * 16807) % 2147483647;
    return last / 2147483647;
  };
  const today = new Date().toISOString().slice(0, 10);
  const year = Array.from({ length: 360 }, (_, back) => {
    const season = 0.35 + 0.65 * Math.abs(Math.sin((back / 360) * Math.PI * 2));
    return chance() > season ? 0 : Math.floor(chance() * chance() * 15);
  });
  github.tell("year", yearOf(today, year));
  const { app, page, home } = await withBeans(root, github);
  await sized(app, 1440, 960);
  const card = (name: string) => page.getByRole("article", { name, exact: true });
  for (const name of ["garden-notes", "seed-labels"]) {
    await fetched(page, `garden/${name}`);
    await expect(card(name)).toContainText("Nothing to commit");
  }
  const notes = path.join(home, "github", "garden-notes");
  for (const file of ["beans", "peas", "pond", "wall"])
    writeFileSync(path.join(notes, `${file}.md`), "New\n");
  const beans = path.join(home, "github", "beans");
  for (const words of ["Sow earlier", "The second row"]) {
    writeFileSync(path.join(beans, "plan.md"), `${words}\n`);
    github.git(beans, "add", "-A");
    github.git(
      beans,
      ...["-c", "user.name=Someone", "-c", "user.email=someone@example.com"],
      ...["commit", "-q", "-m", words],
    );
  }
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("list", { name: "What waits" }).getByRole("listitem")).toHaveCount(4);
  await taken(page, "github");
  await app.close();
  await github.close();
  // small enough to go along with the code
  for (const name of ["desk", "github"])
    expect(readFileSync(path.join(PICTURES, `${name}.png`)).length).toBeLessThan(400_000);
});
