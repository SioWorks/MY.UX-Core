import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { type BrowserWindow, dialog, nativeImage } from "electron";
import { isSafeName, Refused, within } from "./guard";
import { isPicturePath, LOOK } from "./home";
import { swapIn } from "./swap";

// THE PICTURE BEHIND: chosen through the computer's own file window, scaled
// once to 2880 px wide and kept as a JPEG in the home's `look/` — in the
// open, beside the brains, carried by git like everything else. The window
// gets it back as a data URL, the only picture its safety rules let it show.

const WIDTH = 2880;
const QUALITY = 86;
const PICTURE_LIMIT = 25 * 1024 * 1024;

/** A name for the kept picture: the chosen one's, made safe for every system. */
function nameFor(file: string): string {
  const stem = path
    .basename(file, path.extname(file))
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 80);
  const name = `${stem || "picture"}.jpg`;
  return isSafeName(name) ? name : "picture.jpg";
}

/** Asks for a picture and keeps it in `look/`; its home-relative path, or null when nothing was chosen. */
export async function choosePicture(
  home: string,
  win: BrowserWindow | null,
): Promise<string | null> {
  const options = {
    title: "A picture behind MY.UX",
    properties: ["openFile" as const],
    filters: [{ name: "Pictures", extensions: ["jpg", "jpeg", "png", "webp"] }],
  };
  const chosen = win
    ? await dialog.showOpenDialog(win, options)
    : await dialog.showOpenDialog(options);
  const file = chosen.filePaths[0];
  if (chosen.canceled || !file) return null;
  const bytes = await readFile(file);
  if (bytes.byteLength > PICTURE_LIMIT) throw new Refused("too-large");
  let image = nativeImage.createFromBuffer(bytes);
  if (image.isEmpty()) throw new Refused("not-a-picture");
  const { width } = image.getSize();
  if (width > WIDTH) image = image.resize({ width: WIDTH, quality: "best" });
  const relative = `${LOOK}/${nameFor(file)}`;
  const full = await within(home, relative).catch(async (error) => {
    if (error instanceof Refused && error.reason === "missing") {
      await mkdir(path.join(home, LOOK), { recursive: true });
      return within(home, relative);
    }
    throw error;
  });
  const aside = path.join(path.dirname(full), `.${path.basename(full)}.${randomUUID()}.myux-tmp`);
  await swapIn(aside, full, image.toJPEG(QUALITY));
  return relative;
}

/** A picture from `look/`, as a data URL. */
export async function pictureData(home: string, relative: string): Promise<string> {
  if (!isPicturePath(relative)) throw new Refused("outside");
  const full = await within(home, relative);
  let bytes: Buffer;
  try {
    bytes = await readFile(full);
  } catch {
    throw new Refused("missing");
  }
  if (bytes.byteLength > PICTURE_LIMIT) throw new Refused("too-large");
  const kind = /\.png$/i.test(relative) ? "png" : /\.webp$/i.test(relative) ? "webp" : "jpeg";
  return `data:image/${kind};base64,${bytes.toString("base64")}`;
}
