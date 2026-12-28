import { CHANNEL, type Differs } from "../../shared/bridge";
import { dropGiven, moveGiven } from "../home/home";
import { foundationSet, makeFoundation, readFoundation } from "../notes/foundation";
import type { LastSeen } from "../notes/lastseen";
import { measurer } from "../notes/measure";
import { brainHolds, makeFolder, moveEntry, trashBrain, trashEntry } from "../notes/moves";
import {
  allNotes,
  BRAINS,
  listBrains,
  listNotes,
  makeBrain,
  pointedFrom,
  readNote,
  searchNotes,
} from "../notes/notes";
import type { keepWritten } from "../notes/written";
import { answer, aside, isText, toBin, withHome } from "./answers";

// THE BRAINS AND THEIR NOTES, asked for. Whatever writes, moves or takes one away goes through
// `written`, which keeps the marks of what MY.UX wrote by itself, and through it `seen`, how each note was last seen.

/** How many notes are held against how they were last seen, at one question. */
const MOST = 40;

const nameOf = (at: string) => (at.split("/").pop() ?? at).replace(/\.md$/i, "");

export function answerNotes(written: ReturnType<typeof keepWritten>, seen: LastSeen): void {
  answer(CHANNEL.brainsList, () => withHome((home) => listBrains(home)));
  answer(CHANNEL.brainsMake, (name) => {
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome((home) => makeBrain(home, name));
  });
  answer(CHANNEL.brainsHolds, (name) => {
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome((home) => brainHolds(home, name));
  });
  answer(CHANNEL.brainsTrash, (name) => {
    if (!isText(name)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const gone = await trashBrain(home, name, toBin);
      await written.gone(home, `${BRAINS}/${gone}`);
      await dropGiven(home, `${BRAINS}/${gone}`).catch(aside);
      return gone;
    });
  });

  answer(CHANNEL.notesList, (brain) => {
    if (!isText(brain)) return { ok: false, reason: "name" };
    return withHome((home) => listNotes(home, brain));
  });
  answer(CHANNEL.notesAll, () => withHome((home) => allNotes(home)));
  answer(CHANNEL.notesRead, (relative) => {
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => readNote(home, relative));
  });
  answer(CHANNEL.notesLook, (relative) => {
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => seen.look(home, relative));
  });
  const measure = measurer();
  answer(CHANNEL.notesMeasure, () => withHome(measure));
  answer(CHANNEL.notesDiffers, (paths) => {
    const asked = Array.isArray(paths) ? paths.filter(isText).slice(0, MOST) : [];
    return withHome(async (home) => {
      const out: Differs[] = [];
      // one that went meanwhile, or cannot be read, is left out; the others are told
      for (const at of asked) {
        const told = await seen.differs(home, at).catch(() => null);
        if (told) out.push(told);
      }
      return out;
    });
  });
  answer(CHANNEL.notesSearch, (query) => {
    if (!isText(query)) return { ok: true, value: [] };
    return withHome((home) => searchNotes(home, query.slice(0, 200)));
  });
  answer(CHANNEL.notesPointedFrom, (relative) => {
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome(async (home) => pointedFrom(home, relative, await foundationSet(home)));
  });

  answer(CHANNEL.notesSave, (relative, text, basedOn, why) => {
    if (!isText(relative)) return { ok: false, reason: "outside" };
    if (!isText(text)) return { ok: false, reason: "not-text" };
    if (basedOn !== null && !isText(basedOn)) return { ok: false, reason: "changed" };
    return withHome((home) =>
      written.save(home, relative, text, basedOn, isText(why) ? why : undefined),
    );
  });
  answer(CHANNEL.notesMakeFolder, (relative) => {
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => makeFolder(home, relative));
  });
  answer(CHANNEL.notesMove, (from, to) => {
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
      await moveGiven(home, from, done.path).catch(aside);
      return done;
    });
  });
  answer(CHANNEL.notesTrash, (relative) => {
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome(async (home) => {
      const gone = await trashEntry(home, relative, toBin);
      await written.gone(home, gone);
      await dropGiven(home, gone).catch(aside);
      return gone;
    });
  });

  answer(CHANNEL.notesWritten, () => withHome((home) => written.all(home)));
  answer(CHANNEL.notesAccept, (paths) => {
    const files = Array.isArray(paths) ? paths.filter(isText) : [];
    return withHome(async (home) => {
      await written.accept(home, files);
      return null;
    });
  });

  answer(CHANNEL.notesFoundation, () => withHome((home) => readFoundation(home)));
  answer(CHANNEL.notesMakeFoundation, (why) => {
    return withHome(async (home) => {
      const made = await makeFoundation(home);
      for (const file of made) {
        if (isText(why)) await written.wrote(home, file, null, "", why);
        else void seen.wrote(home, file, null, "");
      }
      return made;
    });
  });
}
