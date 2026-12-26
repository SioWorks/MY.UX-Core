import path from "node:path";
import { type ElectronApplication, expect, type Page } from "@playwright/test";
import type { MadeUpGitHub } from "../github/github";
import { launch, makeHome, sized, withGh } from "./launch";

// How a check of the module GitHub begins: MY.UX open on its page, the module added to a new home,
// and one repository, "beans", fetched from the made-up GitHub.

export const beans = (page: Page) => page.getByRole("article", { name: "beans", exact: true });

/** Fetches a repository from its link, as pasted by hand. */
export async function fetched(page: Page, link: string): Promise<void> {
  await page.getByRole("button", { name: "+ Add from GitHub" }).click();
  const field = page.getByRole("textbox", { name: "The repository's link on GitHub" });
  await field.fill(link);
  await field.press("Enter");
}

export async function withBeans(
  root: string,
  github: MadeUpGitHub,
  /** What is to stand in for something before the workbench opens. */
  first?: (app: ElectronApplication) => Promise<void>,
): Promise<{ app: ElectronApplication; page: Page; home: string }> {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"), github.withGh);
  await first?.(app);
  await withGh(app, github.answers);
  await makeHome(app, page, home);
  await sized(app, 1440, 900);
  const rail = page.getByRole("navigation", { name: "MY.UX" });
  await rail.getByRole("button", { name: /^Modules/ }).click();
  await page
    .getByRole("region", { name: "Modules" })
    .getByRole("button", { name: "GitHub" })
    .click();
  const module = page.getByRole("region", { name: "GitHub", exact: true });
  await module.getByRole("button", { name: "+ Add to home" }).click();
  await module.getByRole("button", { name: "Open", exact: true }).click();
  await fetched(page, "github.com/garden/beans");
  await expect(beans(page)).toContainText("Nothing to commit");
  return { app, page, home };
}
