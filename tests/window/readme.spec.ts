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
//   npm run build && MYUX_PICTURES=1 npx playwright test readme
// from the build people get: the one for the checks holds parts made only for them.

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

/** A picture of nobody's: a hill at sunrise, drawn on the page; the bar shows it as the person's own. */
async function ownPicture(page: Page, home: string): Promise<void> {
  const drawn = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const draw = canvas.getContext("2d") as CanvasRenderingContext2D;
    const sky = draw.createLinearGradient(0, 0, 0, 512);
    for (const [at, colour] of [
      [0, "#3b4a8c"],
      [0.45, "#e8896b"],
      [0.7, "#ffd9a0"],
    ] as const)
      sky.addColorStop(at, colour);
    draw.fillStyle = sky;
    draw.fillRect(0, 0, 512, 512);
    draw.fillStyle = "#fff3d6";
    draw.beginPath();
    draw.arc(300, 300, 62, 0, 7);
    draw.fill();
    for (const [colour, y, bend] of [
      ["#6d5a86", 330, 90],
      ["#3f4570", 400, -70],
    ] as const) {
      draw.fillStyle = colour;
      draw.beginPath();
      draw.moveTo(0, y);
      draw.quadraticCurveTo(200, y - bend, 512, y + bend / 3);
      draw.lineTo(512, 512);
      draw.lineTo(0, 512);
      draw.fill();
    }
    return canvas.toDataURL("image/png").split(",")[1] ?? "";
  });
  mkdirSync(path.join(home, "look", "profile"), { recursive: true });
  writeFileSync(path.join(home, "look", "profile", "Me.png"), Buffer.from(drawn, "base64"));
  await page.evaluate(() => window.myux.choices.setProfile("look/profile/Me.png"));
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
  const note = page.getByRole("region", { name: "Note" });
  await expect(note).toContainText("Runner beans");
  await ownPicture(page, home);
  await page.reload();
  // an AI wrote in it meanwhile: marked where and what
  const wall = path.join(home, "brains", "Garden", "The south wall.md");
  const places = page.getByRole("navigation", { name: "MY.UX" });
  await places.getByRole("button", { name: /^Desk/ }).click();
  await expect(note).toContainText("Runner beans");
  writeFileSync(
    wall,
    readFileSync(wall, "utf8")
      .replace("- Two rows, a hand apart\n", "- Three rows, a hand apart\n")
      .replace("never at noon\n", "never at noon\n- Straw between the rows from June on\n"),
  );
  await expect(note).toContainText("Straw between");
  await expect(page.locator(".shell-you img")).toBeVisible();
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
  for (const note of [
    ...["Garden/The south wall", "Garden/Seeds", "Garden/Beds/Beans", "Garden/Beds/Peas"],
    ...["Kitchen/Winter soups", "Kitchen/Bread", "Ideas/A pond"],
  ]) {
    const file = path.join(home, "brains", `${note}.md`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `# ${path.basename(note)}\n`);
  }
  await ownPicture(page, home);
  await page.reload();
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^GitHub/ })
    .click();
  await expect(page.getByRole("list", { name: "What waits" }).getByRole("listitem")).toHaveCount(4);
  await expect(card("beans")).toContainText("beans.example");
  await page.mouse.move(700, 500);
  await taken(page, "github");
  // the bar's menu, over the deck
  await page.mouse.move(700, 500);
  const places = page.getByRole("navigation", { name: "MY.UX" });
  await places.getByRole("button", { name: "Deck" }).click();
  await settled(page);
  await places.getByRole("button", { name: /^GitHub/ }).hover();
  await expect(
    page
      .getByRole("dialog", { name: "GitHub", exact: true })
      .getByRole("button", { name: /^beans/ }),
  ).toContainText("to push");
  await taken(page, "bar");
  await app.close();
  await github.close();
  // small enough to go along with the code
  for (const name of ["desk", "github", "bar"])
    expect(readFileSync(path.join(PICTURES, `${name}.png`)).length).toBeLessThan(400_000);
});
