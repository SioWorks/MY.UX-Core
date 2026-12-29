import type { ElectronApplication, Page } from "@playwright/test";

// STANDS IN for what a check must not reach: the AIs, the system's lock and the browser, in the
// engine; and adds a made-up key by hand, as a person would.

export const CLAUDE = "sk-ant-made-up-4Qx2";
export const GPT = "sk-made-up-9fTz";

type StoodIn = {
  asked: { url: string; model: string; text: string }[];
  opened: string[];
  wait: number;
  status: number;
};
/** Stands in for the AIs, the system's lock and the browser, in the engine. */
export async function standIn(app: ElectronApplication): Promise<void> {
  await app.evaluate(
    ({ net, safeStorage, shell }, good) => {
      const turned = (s: string) => [...s].reverse().join("");
      Object.assign(safeStorage, {
        isAsyncEncryptionAvailable: async () => true,
        encryptStringAsync: async (s: string) => Buffer.from(`locked:${turned(s)}`),
        decryptStringAsync: async (b: Buffer) => ({
          shouldReEncrypt: false,
          result: turned(b.toString().slice("locked:".length)),
        }),
        getSelectedStorageBackend: () => "gnome_libsecret",
      });
      const stood = { asked: [], opened: [], wait: 0, status: 200 } as StoodIn;
      Object.assign(globalThis, { stood });
      shell.openExternal = async (url: string) => void stood.opened.push(url);
      const right: [RegExp, string][] = [
        [/\bi\b/g, "I"],
        [/\bcann\b/g, "can"],
        [/\bthen enough\b/g, "than enough"],
        [/\bgramar\b/g, "grammar"],
        [/\bside next\b/g, "side, next"],
        [/\bthe the\b/g, "the"],
      ];
      net.fetch = (async (url: string, init: RequestInit) => {
        const body = JSON.parse(String(init.body));
        const text = String(body.messages.at(-1).content).replace(/^<text>\n|\n<\/text>$/g, "");
        stood.asked.push({ url, model: body.model, text });
        if (stood.wait) await new Promise((done) => setTimeout(done, stood.wait));
        if (!good.some((key) => JSON.stringify(init.headers).includes(key)))
          return Response.json({ error: {} }, { status: 401 });
        if (stood.status !== 200) return Response.json({ error: {} }, { status: stood.status });
        const words = JSON.stringify({
          // asked for the words of a commit, of a version, which skill opens, or for a text corrected
          text: text.includes("<sentence>")
            ? (/water/i.test(text.split("<sentence>")[1] ?? "") &&
                /^(\d+)\. water-the-beds:/m.exec(text)?.[1]) ||
              "none"
            : text.includes("<changes>")
              ? "The second bed is sown"
              : text.includes("<commits>")
                ? "Two new beds.\n\n- The third bed\n- The fourth bed"
                : right.reduce((now, [was, is]) => now.replace(was, is), text),
        });
        return Response.json(
          url.includes("anthropic")
            ? { stop_reason: "end_turn", content: [{ type: "text", text: words }] }
            : { choices: [{ finish_reason: "stop", message: { content: words } }] },
        );
      }) as unknown as typeof net.fetch;
    },
    [CLAUDE, GPT],
  );
}
export const stood = (app: ElectronApplication): Promise<StoodIn> =>
  app.evaluate(() => (globalThis as unknown as { stood: StoodIn }).stood);
export const now = (app: ElectronApplication, change: Partial<StoodIn>) =>
  app.evaluate((_, to) => {
    Object.assign((globalThis as unknown as { stood: StoodIn }).stood, to);
  }, change);

export const api = (page: Page) => page.getByRole("button", { name: "API", exact: true });
export const menu = (page: Page) => page.getByRole("dialog", { name: "The API" });
export const addKey = async (page: Page, ai: string, key: string) => {
  await menu(page)
    .getByRole("button", { name: `Add a key for ${ai}` })
    .click();
  await menu(page)
    .getByRole("textbox", { name: `The key for ${ai}` })
    .fill(key);
  await menu(page).getByRole("button", { name: "Add", exact: true }).click();
};
