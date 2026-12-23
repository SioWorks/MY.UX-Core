import path from "node:path";
import { app, BrowserWindow, type IpcMainInvokeEvent, ipcMain, shell } from "electron";
import { CHANNEL, type Change, type HomeResult, type Result } from "../shared/bridge";
import { foundationSet, makeFoundation, readFoundation } from "./foundation";
import { Refused } from "./guard";
import {
  addModule,
  currentHome,
  makeHome,
  openHome,
  readChoices,
  readyHome,
  setLook,
  switchPart,
} from "./home";
import { choosePicture, pictureData } from "./look";
import { brainHolds, makeFolder, moveEntry, trashBrain, trashEntry } from "./moves";
import {
  allNotes,
  BRAINS,
  listBrains,
  listNotes,
  makeBrain,
  pointedFrom,
  readNote,
  searchNotes,
} from "./notes";
import { keepOwn } from "./own";
import { stopWatching, watchHome } from "./watch";
import { keepWritten } from "./written";

// THE BRIDGE, the engine's side: every request the window may make, each one
// checked here — who asks, what it hands over — before the guards see it.

/** Only the main page of one of our own windows may ask. */
function windowOf(event: IpcMainInvokeEvent): BrowserWindow {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || event.senderFrame !== event.sender.mainFrame) {
    throw new Error("a request from outside MY.UX's own window");
  }
  return win;
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function tellWindows(change: Change): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(CHANNEL.changed, change);
}

async function startWatch(): Promise<void> {
  const home = await readyHome();
  if (home) watchHome(home, tellWindows);
  else stopWatching();
}

async function afterHome(result: HomeResult): Promise<HomeResult> {
  if (result.ok) await startWatch();
  return result;
}

/** A request about notes: needs a ready home, and turns a guard's refusal into a reason. */
async function withHome<T>(work: (home: string) => Promise<T>): Promise<Result<T>> {
  const home = await readyHome();
  if (!home) return { ok: false, reason: "no-home" };
  try {
    return { ok: true, value: await work(home) };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.reason };
    // the computer's own no — a file in use, a full disk, no right to it — is said, not thrown
    if (typeof (error as NodeJS.ErrnoException)?.code === "string") {
      console.error(error);
      return { ok: false, reason: "computer" };
    }
    throw error;
  }
}

/** Into the system's bin; it may refuse: a file still in use, no bin on that disk. */
const toBin = (full: string): Promise<void> =>
  shell.trashItem(full).catch((error) => {
    console.error(error);
    throw new Refused("bin");
  });

const nameOf = (at: string) => (at.split("/").pop() ?? at).replace(/\.md$/i, "");

export function openBridge(): void {
  const written = keepWritten(path.join(app.getPath("userData"), "written.json"));
  const own = keepOwn(
    app.getAppPath(),
    path.join(app.getPath("userData"), "own-seen.json"),
    app.getVersion(),
  );
  ipcMain.handle(CHANNEL.homeCurrent, (event) => {
    windowOf(event);
    return currentHome();
  });
  ipcMain.handle(CHANNEL.homeMake, async (event) => afterHome(await makeHome(windowOf(event))));
  ipcMain.handle(CHANNEL.homeOpen, async (event) => afterHome(await openHome(windowOf(event))));

  ipcMain.handle(CHANNEL.brainsList, (event) => {
    windowOf(event);
    return withHome((home) => listBrains(home));
  });
  ipcMain.handle(CHANNEL.brainsMake, (event, name: unknown) => {
    windowOf(event);
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome((home) => makeBrain(home, name));
  });
  ipcMain.handle(CHANNEL.brainsHolds, (event, name: unknown) => {
    windowOf(event);
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome((home) => brainHolds(home, name));
  });
  ipcMain.handle(CHANNEL.brainsTrash, (event, name: unknown) => {
    windowOf(event);
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const gone = await trashBrain(home, name, toBin);
      await written.gone(home, `${BRAINS}/${gone}`);
      return gone;
    });
  });
  ipcMain.handle(CHANNEL.choicesRead, (event) => {
    windowOf(event);
    return withHome((home) => readChoices(home));
  });
  ipcMain.handle(CHANNEL.choicesSwitch, (event, id: unknown, on: unknown) => {
    windowOf(event);
    if (!isText(id) || typeof on !== "boolean") return { ok: false, reason: "name" };
    return withHome((home) => switchPart(home, id, on));
  });
  ipcMain.handle(CHANNEL.choicesAdd, (event, id: unknown, added: unknown) => {
    windowOf(event);
    if (!isText(id) || typeof added !== "boolean") return { ok: false, reason: "name" };
    return withHome((home) => addModule(home, id, added));
  });
  ipcMain.handle(CHANNEL.lookChoose, (event) => {
    const win = windowOf(event);
    return withHome((home) => choosePicture(home, win));
  });
  ipcMain.handle(CHANNEL.lookPicture, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => pictureData(home, relative));
  });
  ipcMain.handle(CHANNEL.choicesLook, (event, look: unknown) => {
    windowOf(event);
    return withHome((home) => setLook(home, look));
  });
  ipcMain.handle(CHANNEL.notesAll, (event) => {
    windowOf(event);
    return withHome((home) => allNotes(home));
  });
  ipcMain.handle(CHANNEL.notesSearch, (event, query: unknown) => {
    windowOf(event);
    if (!isText(query)) return { ok: true, value: [] };
    return withHome((home) => searchNotes(home, query.slice(0, 200)));
  });
  ipcMain.handle(CHANNEL.notesPointedFrom, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome(async (home) => pointedFrom(home, relative, await foundationSet(home)));
  });
  ipcMain.handle(CHANNEL.notesFoundation, (event) => {
    windowOf(event);
    return withHome((home) => readFoundation(home));
  });
  ipcMain.handle(CHANNEL.notesMakeFoundation, (event, why: unknown) => {
    windowOf(event);
    return withHome(async (home) => {
      const made = await makeFoundation(home);
      if (isText(why)) for (const file of made) await written.wrote(home, file, null, "", why);
      return made;
    });
  });
  ipcMain.handle(CHANNEL.notesMakeFolder, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => makeFolder(home, relative));
  });
  ipcMain.handle(CHANNEL.notesMove, (event, from: unknown, to: unknown) => {
    windowOf(event);
    if (!isText(from) || !isText(to)) return { ok: false, reason: "outside" };
    return withHome(async (home) => {
      const [old, now] = [nameOf(from), nameOf(to)];
      const why = old === now ? `${old} moved` : `${old} is now ${now}`;
      const mended: Parameters<typeof written.wrote>[] = [];
      const done = await moveEntry(home, from, to, async (file, before, after) => {
        mended.push([home, file, before, after, why]);
      });
      await written.moved(home, from, done.path);
      for (const one of mended) await written.wrote(...one);
      return done;
    });
  });
  ipcMain.handle(CHANNEL.notesTrash, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome(async (home) => {
      const gone = await trashEntry(home, relative, toBin);
      await written.gone(home, gone);
      return gone;
    });
  });
  ipcMain.handle(CHANNEL.notesList, (event, brain: unknown) => {
    windowOf(event);
    if (!isText(brain)) return { ok: false, reason: "name" };
    return withHome((home) => listNotes(home, brain));
  });
  ipcMain.handle(CHANNEL.notesRead, (event, relative: unknown) => {
    windowOf(event);
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => readNote(home, relative));
  });
  ipcMain.handle(
    CHANNEL.notesSave,
    (event, relative: unknown, text: unknown, basedOn: unknown, why: unknown) => {
      windowOf(event);
      if (!isText(relative)) return { ok: false, reason: "outside" };
      if (!isText(text)) return { ok: false, reason: "not-text" };
      if (basedOn !== null && !isText(basedOn)) return { ok: false, reason: "changed" };
      return withHome((home) =>
        written.save(home, relative, text, basedOn, isText(why) ? why : undefined),
      );
    },
  );
  ipcMain.handle(CHANNEL.notesWritten, (event) => {
    windowOf(event);
    return withHome((home) => written.all(home));
  });
  ipcMain.handle(CHANNEL.notesAccept, (event, paths: unknown) => {
    windowOf(event);
    const files = Array.isArray(paths) ? paths.filter(isText) : [];
    return withHome(async (home) => {
      await written.accept(home, files);
      return null;
    });
  });

  ipcMain.handle(CHANNEL.ownRead, (event) => {
    windowOf(event);
    return own.read();
  });
  ipcMain.handle(CHANNEL.ownSeen, async (event, names: unknown) => {
    windowOf(event);
    await own.seen(Array.isArray(names) ? names.filter(isText) : []);
    return null;
  });

  void startWatch();
}
