import path from "node:path";
import { app } from "electron";
import { CHANNEL, type Change, MARK } from "../../shared/bridge";
import { clearAside } from "../github/fetching";
import { readyHome } from "../home/home";
import { WANTS_UPDATE } from "../itself/updating";
import { keepLastSeen } from "../notes/lastseen";
import { stopWatching, watchHome } from "../notes/watch";
import { keepWritten } from "../notes/written";
import { answerAi } from "./ai";
import { aside, tellWindows } from "./answers";
import { answerGitHub } from "./github";
import { answerHome } from "./home";
import { answerItself } from "./itself";
import { answerNotes } from "./notes";
import { answerSkills } from "./skills";

// THE BRIDGE, the engine's side: every request the window may make (`src/shared/bridge.ts`), a file
// for each subject. Here they are put together: what is kept on this computer beside the home, the
// watch over the home that is open, and what ends first when MY.UX closes.

export function openBridge(): void {
  const kept = app.getPath("userData");
  const seen = keepLastSeen(path.join(kept, "last-seen"));
  const written = keepWritten(path.join(kept, "written.json"), seen);

  /** The person's choices are told apart: nothing in the brains is to be read anew for them. A change nobody can name is told to all. */
  function tellChange(change: Change): void {
    if (change.path !== MARK) tellWindows(CHANNEL.changed, change);
    if (change.path === MARK || !change.path) tellWindows(CHANNEL.choicesChanged, null);
  }

  /** The home that is open is watched, and its notes are met; with none, nothing is. */
  async function watchIt(): Promise<void> {
    const home = await readyHome();
    if (!home) return stopWatching();
    watchHome(home, tellChange);
    void seen.meet(home);
    // what a start that ended badly left half fetched
    await clearAside(home).catch(aside);
  }

  const updating = answerItself(kept);
  const github = answerGitHub();
  answerHome({ shown: updating.up, changed: watchIt, leaving: github.endWork });
  answerNotes(written, seen);
  const skills = answerSkills(seen, path.join(kept, "news.json"));
  answerAi(path.join(kept, "keys.json"), github.words, skills.look);

  // MY.UX closed while a repository comes, or gets its newest: git is ended first, what it brought of
  // a repository not yet whole cleared away. A commit is not ended, but made to its end
  app.on("will-quit", (event) => {
    // a note saved a moment ago is written whole first, and its marks with it
    const writing = written.finished();
    if (writing) {
      event.preventDefault();
      void writing.then(() => app.quit());
      return;
    }
    if (!github.busy()) {
      if (!updating.wants()) return;
      event.preventDefault();
      app.exit(WANTS_UPDATE);
      return;
    }
    event.preventDefault();
    void github.endWork().finally(() => app.quit());
  });

  void watchIt().catch(aside);
}
