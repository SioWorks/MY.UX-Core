import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, HEAD, releasesOf, sinceOf } from "../github/answers";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { settled } from "./launch";
import { beans, withBeans } from "./on-github";
import { addKey, api, CLAUDE, standIn, stood } from "./stand-in";

// THE CHECK: a version published from the page. What came since the last one, its words written by
// hand or asked of an AI, kept as a draft, published; and those that are out, read. GitHub, the AI
// and the lock are made up.

test.use({ actionTimeout: 9000 });

let root: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-releases-"));
  github = await madeUpGitHub();
  github.put("garden/beans", { "README.md": "# Beans\n" });
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const versions = (page: Page) =>
  beans(page).getByRole("list", { name: "The versions" }).getByRole("listitem");
const next = (page: Page) => beans(page).getByRole("form", { name: "The next version" });
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});
/** What was sent to GitHub to be published, in turn. */
const sent = () =>
  readFileSync(path.join(github.answers, "asked"), "utf8")
    .split("\n")
    .flatMap((a) => {
      const [, how, what] =
        /^((?:POST|PATCH) repos\/garden\/beans\/releases\S*) (.*)$/.exec(a) ?? [];
      return how && what ? [{ how, ...(JSON.parse(what) as Record<string, unknown>) }] : [];
    });

const second = { id: 2, tag: "0.2.0", words: "The **second** bed.\n\n- twelve kinds" };
const first = { id: 1, tag: "0.1.0" };
/** GitHub with these versions, on the way and by themselves. */
const having = (...these: Parameters<typeof releasesOf>[0]) => ({
  "garden/beans": answerOf({
    releases: these.map(({ tag, draft }) => ({ tag, draft, at: draft ? null : undefined })),
  }),
  "releases/garden/beans": releasesOf(these, { history: [["The fourth bed"], ["The third bed"]] }),
});

test("a version: begun, written by an AI when asked, kept as a draft, published", async () => {
  for (const [name, answer] of Object.entries(having(second, first))) github.tell(name, answer);
  github.tell("since/garden/beans", sinceOf([["The third bed"], ["The fourth bed"]], 12));
  const { app, page } = await withBeans(root, github, standIn);
  await beans(page).getByRole("button", { name: "beans", exact: true }).click();
  await beans(page).getByRole("button", { name: "Releases" }).click();
  await expect(versions(page)).toHaveText([
    "The next version12 commits since 0.2.0",
    /^0\.2\.0Dec 20/,
    /^0\.1\.0Dec 20/,
  ]);
  const number = next(page).getByRole("textbox", { name: "Its number" });
  const words = next(page).getByRole("textbox", { name: "What's new in it, in your own words" });
  await expect(number).toHaveValue("0.3.0");
  await expect(next(page).getByRole("listitem")).toHaveText([
    "The fourth bed",
    "The third bed",
    "and 10 more",
  ]);
  await expect(next(page)).toContainText("Once it's published, everybody can see it and get it.");
  await expect(next(page)).toContainText("up to The fourth bed");

  // Its words asked of an AI: only when pressed, and only the commits' own words are sent.
  const write = next(page).getByRole("button", { name: "Write it for me" });
  await write.click();
  await addKey(page, "Claude", CLAUDE);
  await expect(page.getByRole("dialog", { name: "The API" })).toContainText("Works");
  await api(page).click();
  const before = (await stood(app)).asked.length;
  await write.click();
  await expect(words).toHaveValue("Two new beds.\n\n- The third bed\n- The fourth bed");
  const { asked } = await stood(app);
  expect(asked).toHaveLength(before + 1);
  expect(asked.at(-1)?.text).toContain("<commits>\n- The fourth bed\n- The third bed\n</commits>");
  expect(asked.at(-1)?.text).toContain("<earlier>\nThe **second** bed.");
  await settled(page);
  await page.screenshot(picture("next"));

  // Changed by hand, looked away from, and found again; one that is out is read.
  await words.fill("Two new beds, by hand.");
  await versions(page).filter({ hasText: "Dec 20" }).first().getByRole("button").click();
  const out = beans(page).getByRole("region", { name: "0.2.0" });
  await expect(out.locator("strong")).toHaveText("second");
  await versions(page).first().getByRole("button").click();
  await expect(words).toHaveValue("Two new beds, by hand.");

  // A name that is taken is refused, and what was written stays.
  expect(sent()).toEqual([]);
  github.tell(
    "tag/garden/beans",
    '{"data":{"repository":{"ref":{"target":{"oid":"bbbb","target":null}}}}}',
  );
  await next(page).getByRole("button", { name: "Publish 0.3.0" }).click();
  await expect(next(page)).toContainText("already a version or a tag with that name on GitHub");
  github.untell("tag/garden/beans");

  // Kept as a draft, then published from there.
  const draft = { id: 3, tag: "0.3.0", words: "Two new beds, by hand.", draft: true };
  github.tellThen("releases/", having(draft, second, first));
  await next(page).getByRole("button", { name: "Save as a draft" }).click();
  await expect(beans(page)).toContainText("0.3.0 is saved as a draft.");
  // it is the draft that is written on from then on: saved once more, it does not become a second one
  const form = beans(page).getByRole("form", { name: "The draft 0.3.0" });
  const save = form.getByRole("button", { name: "Save it" });
  await save.click();
  await expect(save).toBeEnabled();
  await versions(page).filter({ hasText: "a draft" }).getByRole("button").click();
  await expect(
    form.getByRole("textbox", { name: "What's new in it, in your own words" }),
  ).toHaveValue("Two new beds, by hand.");
  github.tellThen("releases/3", {
    ...having({ ...draft, draft: false }, second, first),
    "since/garden/beans": sinceOf([]),
  });
  await form.getByRole("button", { name: "Publish 0.3.0" }).click();
  await expect(beans(page)).toContainText("0.3.0 is published.");
  // nothing is new since: there is no next one to begin
  await expect(versions(page)).toHaveText([/^0\.3\.0/, /^0\.2\.0/, /^0\.1\.0/]);
  await expect(next(page)).toHaveCount(0);
  await expect(beans(page).getByRole("region", { name: "0.3.0" })).toContainText("by hand");
  expect(sent()).toEqual([
    {
      how: "POST repos/garden/beans/releases",
      tag_name: "0.3.0",
      target_commitish: HEAD,
      name: "0.3.0",
      body: "Two new beds, by hand.",
      draft: true,
    },
    expect.objectContaining({ how: "PATCH repos/garden/beans/releases/3", draft: true }),
    expect.objectContaining({ how: "PATCH repos/garden/beans/releases/3", draft: false }),
  ]);
  await settled(page);
  await page.screenshot(picture("published"));
  await app.close();
});
