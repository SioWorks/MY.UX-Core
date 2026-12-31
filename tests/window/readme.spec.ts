import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, HEAD, listOf, OLDER, yearOf } from "../github/answers";
import { madeUpGitHub } from "../github/github";
import { madeUpComputer, skillText, waterTheBeds } from "../skills/places";
import { launch, makeHome, settled, sized, withClaude, withGh } from "./launch";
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

/** The page at the README's size, light and dark: one point is one dot, so that the file stays small. */
async function taken(page: Page, name: string): Promise<void> {
  for (const [mode, file] of [
    ["dark", `${name}-dark`],
    ["light", name],
  ] as const) {
    await page.emulateMedia({ colorScheme: mode });
    await expect(page.locator("html")).toHaveAttribute("data-mode", mode);
    await settled(page);
    await page.screenshot({ path: path.join(PICTURES, `${file}.png`), scale: "css" });
  }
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
  await expect(
    page.getByRole("list", { name: "What's waiting" }).getByRole("listitem"),
  ).toHaveCount(4);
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
  await expect(
    page.getByRole("list", { name: "What's waiting" }).getByRole("listitem"),
  ).toHaveCount(4);
  await expect(card("beans")).toContainText("beans.example");
  await page.mouse.move(700, 500);
  await taken(page, "github");
  await app.close();
  await github.close();
  // small enough to go along with the code
  for (const name of ["desk", "github"])
    expect(readFileSync(path.join(PICTURES, `${name}.png`)).length).toBeLessThan(400_000);
});

test("the toolbox", async () => {
  const { places, bin } = madeUpComputer(root);
  const home = path.join(root, "Garden home");
  const put = (file: string, text: string | object) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, typeof text === "string" ? text : JSON.stringify(text));
  };
  const LINE =
    "Used when it is asked for by its name, or when what is asked fits. Not for anything else";
  const skills = (folder: string, names: string[]) => {
    for (const [i, name] of names.entries())
      put(path.join(folder, name, "SKILL.md"), skillText(name, `${LINE}, ${i} times.`));
  };
  // what came in the plugin, what the Claude app brings, and what lies in the account
  const tools = path.join(places, "tools", "skills");
  skills(tools, ["dig", "rake", "prune", "graft", "mow", "stake", "mulch", "sow-in-rows"]);
  const claude = path.join(places, "apps", "Claude");
  const app = path.join(claude, "local-agent-mode-sessions", "skills-plugin", "a", "b", "skills");
  skills(app, ["tables", "slides", "pages", "forms", "morning", "research", "pictures"]);
  const seeds = path.join(claude, "local-agent-mode-sessions", "a", "b", "rpm", "plugin_1");
  skills(path.join(seeds, "skills"), ["label", "dry", "swap", "store"]);
  put(path.join(claude, "claude-code-sessions", "a", "b", "local_1.json"), {
    remoteMcpServersConfig: ["Mail", "Calendar", "Shed"].map((name, i) => ({
      name,
      uuid: `0a1b2c3d-0000-4000-8000-00000000000${i}`,
      url: `https://${name.toLowerCase()}.invalid/mcp`,
    })),
  });
  const own = path.join(places, ".claude.json");
  const usageCount = 3;
  put(own, {
    ...JSON.parse(readFileSync(own, "utf8")),
    skillUsage: Object.fromEntries(
      ["water-the-beds", "garden-tools:oil", "garden-tools:prune", "garden-tools:mow"]
        .concat(["anthropic-skills:letters", "anthropic-skills:tables"])
        .map((name) => [name, { usageCount }]),
    ),
  });
  const { app: running, page } = await launch(path.join(root, "user"), { MYUX_PLACES: places });
  await withClaude(running, bin);
  await makeHome(running, page, home);
  await sized(running, 1440, 860);
  waterTheBeds(home);
  put(
    path.join(home, "skills", "plan-the-year", "SKILL.md"),
    skillText(
      "plan-the-year",
      `Plans what stands where, with the almanac. ${LINE}.`,
      "Ask `almanac`.\n",
    ),
  );
  const rail = page.getByRole("navigation", { name: "MY.UX" });
  await rail.getByRole("button", { name: /^Modules/ }).click();
  const modules = page.getByRole("region", { name: "Modules" });
  await modules.getByRole("button", { name: "Toolbox" }).click();
  await page.getByRole("button", { name: "+ Add to home" }).click();
  await page.evaluate(() => window.myux.skills.switch("water-the-beds", "claude", true));
  await ownPicture(page, home);
  await page.reload();
  await rail.getByRole("button", { name: "Toolbox" }).click();
  // the menu that opened under the pointer goes first: it lies over the list
  await page.mouse.move(700, 852);
  await expect(page.locator(".shell-top[data-moving]")).toHaveCount(0);
  const layers = page.locator(".toolbox-list");
  await expect(layers.getByRole("heading", { name: "Seeds" })).toBeAttached();
  await layers.getByRole("button", { name: /^Garden tools/ }).click();
  await layers.getByRole("button", { name: "water-the-beds" }).first().click();
  await expect(page.getByText("Look at the soil")).toBeVisible();
  await page.mouse.move(700, 852);
  await taken(page, "toolbox");
  await running.close();
  expect(readFileSync(path.join(PICTURES, "toolbox.png")).length).toBeLessThan(400_000);
});

test("the deck", async () => {
  const DAY = 24 * 60 * 60 * 1000;
  const home = path.join(root, "Garden home");
  const write = (name: string, text: string, daysAgo = 0) => {
    const full = path.join(home, name);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
    const at = new Date(Date.now() - daysAgo * DAY - 40 * 60_000);
    utimesSync(full, at, at);
  };
  const words = (many: number) =>
    Array.from({ length: many }, (_, i) => ["the", "warm", "row", "by", "a", "wall"][i % 6]).join(
      " ",
    );
  // three brains, as they grow: notes of every length, a few of them of these days
  let last = 11;
  const chance = () => {
    last = (last * 16807) % 2147483647;
    return last / 2147483647;
  };
  const NOTES: Record<string, string[]> = {
    Garden: [
      ...["The south wall", "Beans", "Peas", "Tomatoes", "Seeds", "Paths", "The shed", "Water"],
      ...["Compost", "Frost", "Potatoes", "Roses", "The hedge", "Tools", "Birds"],
    ],
    Kitchen: ["Bread", "Winter soups", "Salt", "Beans, dried", "Jam", "Knives", "Spices", "Guests"],
    House: ["The roof", "Windows", "Heating", "Paint", "The cellar", "Doors"],
  };
  for (const [brain, names] of Object.entries(NOTES))
    for (const name of names)
      write(
        `brains/${brain}/${name}.md`,
        `${words(30 + Math.round(chance() ** 2 * 900))}\n`,
        Math.round(chance() ** 2 * 50),
      );
  const SAID: [string, string][] = [
    ["Where do the beans go this year?", "Along the south wall, where it is warmest."],
    ["Yes, and write it into the plan", "Done. It stands in the plan, under *This year*."],
    ["Which bed gets the most sun after noon?", "The third one, from the middle of May on."],
    ["Can we save the seeds of the peas?", "Yes. Leave the last pods until they are dry."],
    ["B, the raised bed", "It is in the plan, with what it needs."],
    ["What stands beside the tomatoes?", "Basil on the sunny side, and marigolds at both ends."],
  ];
  const log = (n: number, date: string, title: string, filled: number) => {
    const lines = ["---", `session: G.N.${n}`, `date: ${date}`, `title: ${title}`, "---", ""];
    for (let i = 1; i <= 40; i++) {
      const [ask, tell] = SAID[(i - 1) % SAID.length] ?? ["", ""];
      const more = words(Math.round(40 + chance() ** 1.7 * 700));
      lines.push(`## Prompt ${i}:`, ...(i <= filled ? [ask, ""] : [""]));
      lines.push(`### Answer ${i}:`, ...(i <= filled ? [`${tell}\n\n${more}`, ""] : [""]));
    }
    const at = `brains/Sessions/Garden Notes/Prompt Logs/G.N.${n} - Prompt Log - ${date} -- ${title}.md`;
    write(at, lines.join("\n"), 40 - n * 10);
  };
  write("brains/Sessions/PROMPT LOGS.md", "# Our rules for logs\n", 40);
  log(3, "04.12.2026", "Paths and edges", 33);
  write(
    "brains/Sessions/Garden Notes/Summaries/G.N.3 - Summary - 04.12.2026 -- Paths and edges.md",
    "Done.\n",
    9,
  );
  log(4, "11.12.2026", "A bed for the tomatoes", 30);
  write("AGENTS.md", `${words(420)}\n`, 9);
  write("CLAUDE.md", "@AGENTS.md\n", 9);
  const piece = (part: string, size: string) => ({ part, size });
  write(
    "my.ux.json",
    JSON.stringify({
      format: 1,
      added: ["logs", "github"],
      deck: [piece("desk", "l"), piece("logs", "m"), piece("github", "m")],
    }),
  );
  write("parts/github/github.json", `${JSON.stringify({ format: 1, repositories: [] })}\n`);
  mkdirSync(path.join(root, "user"), { recursive: true });
  writeFileSync(path.join(root, "user", "computer.json"), JSON.stringify({ home }));

  const github = await madeUpGitHub();
  const check = (name: string, conclusion: string) => ({ name, status: "COMPLETED", conclusion });
  const names = ["beans", "garden-notes", "seed-labels"];
  for (const name of names) github.put(`garden/${name}`, { "README.md": `# ${name}\n` });
  const at = new Date(Date.now() - 3 * DAY).toISOString();
  const live = { environment: "Production", commitOid: HEAD, state: "SUCCESS", at };
  github.tell(
    "garden/beans",
    answerOf({
      home: "https://beans.example",
      checks: [check("build", "SUCCESS")],
      deployments: [live],
    }),
  );
  github.tell("garden/garden-notes", answerOf({ isPrivate: true }));
  github.tell(
    "garden/seed-labels",
    answerOf({
      home: "https://labels.example",
      overall: "FAILURE",
      checks: [check("build", "SUCCESS"), check("test", "FAILURE")],
      deployments: [
        { ...live, state: "ERROR" },
        { ...live, commitOid: OLDER, at: new Date(Date.now() - 16 * DAY).toISOString() },
      ],
    }),
  );
  github.tell("mine", listOf([]));
  const { app, page } = await launch(path.join(root, "user"), github.withGh);
  await withGh(app, github.answers);
  await sized(app, 1440, 860);
  const places = page.getByRole("navigation", { name: "MY.UX" });
  await places.getByRole("button", { name: /^GitHub/ }).click();
  const card = (name: string) => page.getByRole("article", { name, exact: true });
  for (const name of names) {
    await fetched(page, `garden/${name}`);
    await expect(card(name)).toContainText("Nothing to commit");
  }
  for (const file of ["beans", "peas", "pond", "wall"])
    writeFileSync(path.join(home, "github", "garden-notes", `${file}.md`), "New\n");
  const beans = path.join(home, "github", "beans");
  for (const line of ["Sow earlier", "The second row"]) {
    writeFileSync(path.join(beans, "plan.md"), `${line}\n`);
    github.git(beans, "add", "-A");
    github.git(
      beans,
      ...["-c", "user.name=Someone", "-c", "user.email=someone@example.com"],
      ...["commit", "-q", "-m", line],
    );
  }
  await ownPicture(page, home);
  await page.reload();
  await places.getByRole("button", { name: /^Deck/ }).click();
  const deck = page.getByRole("region", { name: "Deck" });
  await expect(deck).toContainText("didn't arrive");
  await expect(deck).toContainText("2 to push");
  await expect(deck).toContainText("A bed for the tomatoes");
  await page.mouse.move(700, 130);
  await taken(page, "deck");
  await app.close();
  await github.close();
  expect(readFileSync(path.join(PICTURES, "deck.png")).length).toBeLessThan(400_000);
});
