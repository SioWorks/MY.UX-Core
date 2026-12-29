import { net, safeStorage, shell } from "electron";
import { aiOf } from "../../shared/ai";
import { CHANNEL } from "../../shared/bridge";
import type { Toolbox } from "../../shared/skills";
import { aiService } from "../ai/ai";
import { keepKeys } from "../ai/safe";
import { readChoices } from "../home/home";
import { answer, aside, isText, withGitHub, withHome } from "./answers";

// THE PERSON'S OWN AIs, asked for: their keys, locked on this computer and never handed back, and
// what is asked of them — with the model chosen in the home, and only when the person pressed for it.

type InWords = (home: string, name: string, files: string[]) => Promise<string | null>;

export function answerAi(
  keys: string,
  /** What changed in a repository, and what came since its last version, in words for an AI; null, where something looks like a key. */
  words: { ofChanges: InWords; ofRelease: (home: string, name: string) => Promise<string | null> },
  /** The skills there are, for a sentence to be tried with. */
  skills: (home: string) => Promise<Toolbox>,
): void {
  const ai = aiService(
    keepKeys(keys, safeStorage),
    // through the computer's own way to the internet, its proxy included
    (url, init) => net.fetch(url, init),
  );

  answer(CHANNEL.aiState, () => ai.state());
  answer(CHANNEL.aiAddKey, (id, key) => ai.addKey(id, key));
  answer(CHANNEL.aiRemoveKey, (id) => ai.removeKey(id));
  answer(CHANNEL.aiKeysPage, async (id) => {
    // only these addresses, never one the window hands over
    const page = aiOf(id)?.keysPage;
    if (page) await shell.openExternal(page).catch(aside);
    return null;
  });

  answer(CHANNEL.aiCorrect, async (text) => {
    const chosen = await withHome((home) => readChoices(home));
    return ai.correct(text, chosen.ok ? chosen.value.ai : {});
  });
  answer(CHANNEL.aiDescribe, async (name, files) => {
    const paths = Array.isArray(files) ? files.filter(isText) : [];
    const changes = await withGitHub((home) =>
      words.ofChanges(home, isText(name) ? name : "", paths),
    );
    if (!changes.ok) return { ok: false, why: "moved-on" };
    // something in it looks like a key: nothing of it is sent
    if (changes.value === null) return { ok: false, why: "holds-key" };
    const chosen = await withHome(readChoices);
    return ai.describe(changes.value, chosen.ok ? chosen.value.ai : {});
  });
  answer(CHANNEL.aiRelease, async (name) => {
    const commits = await withGitHub((home) => words.ofRelease(home, isText(name) ? name : ""));
    if (!commits.ok) return { ok: false, why: "moved-on" };
    if (commits.value === null) return { ok: false, why: "holds-key" };
    const chosen = await withHome(readChoices);
    return ai.release(commits.value, chosen.ok ? chosen.value.ai : {});
  });
  answer(CHANNEL.aiOpens, async (sentence) => {
    const [all, chosen] = await Promise.all([withHome(skills), withHome(readChoices)]);
    if (!all.ok) return { ok: false, why: "computer" };
    return ai.opens(sentence, all.value, chosen.ok ? chosen.value.ai : {});
  });
}
