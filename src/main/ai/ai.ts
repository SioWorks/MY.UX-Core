import {
  type AiChoice,
  type AiId,
  type AiResult,
  type AiState,
  type AiUse,
  aiOf,
  type KeyTrouble,
  LONGEST,
  modelFor,
  shownKey,
  whoseKey,
} from "../../shared/ai";
import type { Opened, Toolbox } from "../../shared/skills";
import { type Answer, ask, type Fetch } from "./ask";
import { CORRECT_RULES, correctedOf, TEXT_FORM, wrapped } from "./correct";
import { DESCRIBE_RULES, describedOf, RELEASE_RULES, releasedOf } from "./describe";
import { askedOf, choiceOf, OPENS_RULES, openedOf, opensOf } from "./opens";
import { type Keys, NotKept } from "./safe";

// THE AI SERVICE of the core: the one place that asks an AI, with the person's own key and the
// model chosen for that use. A part asks for what it needs done — "correct this" — and never sees
// a key. Only the words handed over are sent, and only when the person presses for it.

const troubleIn = (answer: Answer): KeyTrouble | null =>
  !answer.ok && (answer.why === "key" || answer.why === "credit") ? answer.why : null;

/** Answers to a new key that leave it out: the AI does not take it, or has not said whether it does. */
const NOT_TAKEN = new Set(["key", "busy", "offline", "slow", "odd"]);

/** The smallest question there is, asked once with a new key: whether it works is then known, not guessed. */
const TRIAL = "This works.";

export function aiService(keys: Keys, fetch: Fetch) {
  const state = async (): Promise<AiState> => ({ keys: await keys.shown(), safe: keys.safe() });

  /** The safe's own no, as an answer. */
  const refused = (error: unknown): AiResult<never> => {
    if (error instanceof NotKept) return { ok: false, why: error.why };
    console.error(error);
    return { ok: false, why: "computer" };
  };

  /** Asks the model chosen for this use, and reads its answer; an answer that is none is said to be odd. */
  async function use(
    which: AiUse,
    choice: AiChoice,
    rules: string,
    text: string,
    read: (came: unknown) => string | null,
  ): Promise<AiResult<{ text: string }>> {
    try {
      const keyed = Object.keys(await keys.shown()) as AiId[];
      const model = modelFor(choice[which], keyed);
      const key = model && (await keys.open(model.ai));
      if (!model || !key) return { ok: false, why: "no-key" };
      const answer = await ask(
        model.ai,
        key,
        { model: model.id, rules, text, form: TEXT_FORM },
        fetch,
      );
      // what the AI said of the key stands beside it in the menu; never reached, nothing is known
      if (answer.ok || answer.why === "key" || answer.why === "credit")
        await keys.did(model.ai, troubleIn(answer));
      if (!answer.ok) return { ...answer, ai: model.aiName };
      const words = read(answer.value);
      return words === null
        ? { ok: false, why: "odd", ai: model.aiName }
        : { ok: true, value: { text: words } };
    } catch (error) {
      return refused(error);
    }
  }

  return {
    state,

    /** Tries a key with one tiny question, and keeps it when the AI takes it. */
    async addKey(id: unknown, typed: unknown): Promise<AiResult<AiState>> {
      const ai = aiOf(id);
      const key = typeof typed === "string" ? typed.trim() : "";
      if (!ai || !/^[\x21-\x7e]{8,400}$/.test(key)) return { ok: false, why: "not-a-key" };
      // a key that is plainly another AI's is sent to no one
      const whose = whoseKey(key);
      if (whose && whose.id !== ai.id) return { ok: false, why: "others-key", ai: whose.name };
      const [first] = ai.models;
      if (!first) return { ok: false, why: "model", ai: ai.name };
      try {
        if (!(await keys.ready())) return { ok: false, why: "no-safe" };
        const answer = await ask(
          ai.id,
          key,
          { model: first.id, rules: CORRECT_RULES, text: wrapped(TRIAL), form: TEXT_FORM },
          fetch,
        );
        if (!answer.ok && NOT_TAKEN.has(answer.why)) return { ...answer, ai: ai.name };
        await keys.put(ai.id, key, shownKey(ai, key), troubleIn(answer));
        return { ok: true, value: await state() };
      } catch (error) {
        return refused(error);
      }
    },

    async removeKey(id: unknown): Promise<AiResult<AiState>> {
      const ai = aiOf(id);
      try {
        if (ai) await keys.remove(ai.id);
        return { ok: true, value: await state() };
      } catch (error) {
        return refused(error);
      }
    },

    /** The text with its spelling and grammar right, and nothing else in it changed. */
    async correct(text: unknown, choice: AiChoice): Promise<AiResult<{ text: string }>> {
      if (typeof text !== "string" || !text.trim()) return { ok: false, why: "empty" };
      if (text.length > LONGEST) return { ok: false, why: "too-long" };
      return use("correct", choice, CORRECT_RULES, wrapped(text), (came) =>
        correctedOf(text, came),
      );
    },

    /** The words for a commit, from what it changes, laid out by the engine itself (`committing.ts`). */
    describe: (changes: string, choice: AiChoice): Promise<AiResult<{ text: string }>> =>
      use("commit", choice, DESCRIBE_RULES, changes, describedOf),

    /** The words for a version, from the commits since the last one (`releasing.ts`). */
    release: (commits: string, choice: AiChoice): Promise<AiResult<{ text: string }>> =>
      use("commit", choice, RELEASE_RULES, commits, releasedOf),

    /** Which skill a sentence would open, out of these. */
    async opens(
      sentence: unknown,
      from: Pick<Toolbox, "mine" | "sets">,
      choice: AiChoice,
    ): Promise<AiResult<Opened>> {
      if (typeof sentence !== "string" || !sentence.trim()) return { ok: false, why: "empty" };
      const skills = choiceOf(from);
      if (!skills.length) return { ok: true, value: null };
      const said = await use(
        "skill",
        choice,
        OPENS_RULES,
        askedOf(skills, sentence.trim()),
        opensOf(skills),
      );
      return said.ok ? { ok: true, value: openedOf(skills, said.value.text) } : said;
    },
  };
}
