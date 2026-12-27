import path from "node:path";
import { app, clipboard, shell } from "electron";
import { CHANNEL } from "../../shared/bridge";
import { CORE, keepUpdating } from "../itself/updating";
import { isWorkshop } from "../itself/workshop";
import { keepOwn } from "../notes/own";
import { gitHere } from "../programs/git";
import { answer, isText } from "./answers";

// MY.UX ITSELF, asked for: its own files to read, a newer version of it, whether it is the workshop;
// and the clipboard, which the window may only read when the person pastes.

export function answerItself(kept: string) {
  const folder = app.getAppPath();
  const own = keepOwn(folder, path.join(kept, "own-seen.json"), app.getVersion());
  const updating = keepUpdating({
    folder,
    version: app.getVersion(),
    workshop: isWorkshop(),
    git: gitHere,
  });

  answer(CHANNEL.ownRead, () => own.read());
  answer(CHANNEL.ownSeen, async (names) => {
    await own.seen(Array.isArray(names) ? names.filter(isText) : []);
    return null;
  });
  answer(CHANNEL.ownWorkshop, () => isWorkshop());

  answer(CHANNEL.updateHere, () => updating.here());
  answer(CHANNEL.updateLook, () => updating.look());
  answer(CHANNEL.updateNow, () => {
    if (!updating.want()) return false;
    // closed as by the person: what was typed is kept, what is on its way ends first
    app.quit();
    return true;
  });
  answer(CHANNEL.updatePage, async () => {
    await shell.openExternal(CORE);
    return null;
  });

  answer(CHANNEL.clipboardRead, () => clipboard.readText());

  return updating;
}
