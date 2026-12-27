import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { type BrowserWindow, dialog } from "electron";
import { isSafeName, Refused, within } from "../disk/guard";
import { swapIn } from "../disk/swap";
import { isPicturePath, isProfilePath, LOOK, PROFILE } from "./home";
import { pictureIn } from "./upright";

// THE PERSON'S PICTURES, in the home's `look/` — in the open, beside the brains, carried by git like
// everything else. The one behind: scaled once to 2880 px wide, a JPEG. Their own, at the bar's
// beginning: a square from its middle, 512 px, in `look/profile/`. Each is chosen through the
// computer's own file window; the window gets it back as a data URL, the only picture its safety
// rules let it show.

const WIDTH = 2880;
/** The person's own: as large as it is ever shown, on the finest screen. */
const SQUARE = 512;
const QUALITY = 86;
const PICTURE_LIMIT = 25 * 1024 * 1024;

/** A name for the kept picture: the chosen one's, made safe for every system. */
function nameFor(file: string, ending = "jpg"): string {
  const stem = path
    .basename(file, path.extname(file))
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 80);
  const name = `${stem || "picture"}.${ending}`;
  return isSafeName(name) ? name : `picture.${ending}`;
}

/** Asks for a picture: the file chosen and what is in it, or null when none was. */
async function chosenBy(win: BrowserWindow | null, title: string) {
  const options = {
    title,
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
  return { file, bytes };
}

/** Keeps a picture in one of the home's own folders for them, made if it is not there. Another of the same name stays, and this one gets a number: two phones call every picture alike. */
async function keep(
  home: string,
  folder: string,
  name: string,
  bytes: Buffer,
  nth = 1,
): Promise<string> {
  const relative = `${folder}/${nth === 1 ? name : name.replace(/(\.\w+)$/, ` ${nth}$1`)}`;
  const full = await within(home, relative).catch(async (error) => {
    if (error instanceof Refused && error.reason === "missing") {
      await mkdir(path.join(home, ...folder.split("/")), { recursive: true });
      return within(home, relative);
    }
    throw error;
  });
  const there = await readFile(full).catch(() => null);
  if (there?.equals(bytes)) return relative;
  if (there) return keep(home, folder, name, bytes, nth + 1);
  const aside = path.join(path.dirname(full), `.${path.basename(full)}.${randomUUID()}.myux-tmp`);
  await swapIn(aside, full, bytes);
  return relative;
}

/** Asks for a picture and keeps it in `look/`; its home-relative path, or null when nothing was chosen. */
export async function choosePicture(
  home: string,
  win: BrowserWindow | null,
): Promise<string | null> {
  const chosen = await chosenBy(win, "A picture behind MY.UX");
  if (!chosen) return null;
  const image = pictureIn(chosen.bytes, () => WIDTH);
  if (image.isEmpty()) throw new Refused("not-a-picture");
  return keep(home, LOOK, nameFor(chosen.file), image.toJPEG(QUALITY));
}

/** Asks for the person's own picture and keeps the square in its middle; its home-relative path, or null when nothing was chosen. */
export async function chooseProfile(
  home: string,
  win: BrowserWindow | null,
): Promise<string | null> {
  const chosen = await chosenBy(win, "Your picture");
  if (!chosen) return null;
  // its shorter side comes down to the square's
  const image = pictureIn(
    chosen.bytes,
    ({ width, height }) => (width * SQUARE) / Math.min(width, height),
  );
  if (image.isEmpty()) throw new Refused("not-a-picture");
  const { width, height } = image.getSize();
  const side = Math.min(width, height);
  const square = image.crop({
    x: Math.floor((width - side) / 2),
    y: Math.floor((height - side) / 2),
    width: side,
    height: side,
  });
  // a PNG may be clear in places, and a JPEG would fill them with black
  const clear = /\.png$/i.test(chosen.file);
  return keep(
    home,
    PROFILE,
    nameFor(chosen.file, clear ? "png" : "jpg"),
    clear ? square.toPNG() : square.toJPEG(QUALITY),
  );
}

/** The person's own pictures kept in the home, the last chosen first. */
export async function profilesIn(home: string): Promise<string[]> {
  const names = await readdir(path.join(home, ...PROFILE.split("/"))).catch(() => []);
  const kept: { relative: string; when: number }[] = [];
  for (const name of names) {
    const relative = `${PROFILE}/${name}`;
    if (!isProfilePath(relative)) continue;
    const about = await stat(path.join(home, ...relative.split("/"))).catch(() => null);
    if (about?.isFile()) kept.push({ relative, when: about.mtimeMs });
  }
  return kept.sort((a, b) => b.when - a.when).map((k) => k.relative);
}

/** A picture from `look/`, as a data URL. */
export async function pictureData(home: string, relative: string): Promise<string> {
  if (!isPicturePath(relative) && !isProfilePath(relative)) throw new Refused("outside");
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
