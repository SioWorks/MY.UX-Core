// THE AIs MY.UX CAN ASK, each with a key of the person's own: their names, where a key is made,
// and the models offered — a short list, the least costly first — and what in MY.UX uses them.
// Plain data, the same for the engine and the window. How each is asked: `src/main/ai/ask.ts`.

export type AiId = "claude" | "chatgpt" | "gemini";

export type AiModel = { id: string; name: string };

export type Ai = {
  id: AiId;
  name: string;
  /** Its sign in the menu. */
  sign: string;
  /** Whose it is: the key is made there. */
  maker: string;
  keysPage: string;
  /** What is to be known before a key is given. */
  note?: string;
  /** What its keys begin with, where that is known: the shown form keeps it. */
  begins: readonly string[];
  models: readonly AiModel[];
};

export const AIS: readonly Ai[] = [
  {
    id: "claude",
    name: "Claude",
    sign: "C",
    maker: "Anthropic",
    keysPage: "https://platform.claude.com/settings/keys",
    begins: ["sk-ant-"],
    models: [
      { id: "claude-haiku-5-5", name: "Haiku 5.5" },
      { id: "claude-sonnet-5-6", name: "Sonnet 5.6" },
      { id: "claude-opus-5-6", name: "Opus 5.6" },
    ],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    sign: "G",
    maker: "OpenAI",
    keysPage: "https://platform.openai.com/api-keys",
    begins: ["sk-proj-", "sk-"],
    models: [
      { id: "gpt-6-luna", name: "GPT-6 Luna" },
      { id: "gpt-6.2-sol", name: "GPT-6.2 Sol" },
    ],
  },
  {
    id: "gemini",
    name: "Gemini",
    sign: "✦",
    maker: "Google",
    keysPage: "https://aistudio.google.com/apikey",
    note: "With a free key, Google may use what you send to improve its products. With a paid one, it doesn't.",
    begins: ["AIza"],
    models: [
      { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite" },
      { id: "gemini-helium", name: "Gemini Helium" },
    ],
  },
];

/** What in MY.UX asks an AI: each uses a model of its own, chosen in the API menu. */
export type AiUse = "correct" | "commit" | "skill";
export const USES: readonly { id: AiUse; name: string; what: string }[] = [
  { id: "correct", name: "Correct", what: "spelling, grammar" },
  { id: "commit", name: "Write it for me", what: "commits and versions" },
  { id: "skill", name: "Try a sentence", what: "which skill it opens" },
];

/** The model each use was given; one not named uses the first there is a key for. */
export type AiChoice = Partial<Record<AiUse, string>>;

/** A model, and the AI it belongs to. */
export type ModelUsed = { ai: AiId; aiName: string; id: string; name: string };

export const aiOf = (id: unknown): Ai | undefined => AIS.find((a) => a.id === id);
export const isUse = (id: unknown): id is AiUse => USES.some((u) => u.id === id);
export const isModel = (id: unknown): boolean => AIS.some((a) => a.models.some((m) => m.id === id));

/** The model a use asks: the one chosen where its AI has a key here, else the first with a key; null without any. */
export function modelFor(chosen: string | undefined, keyed: readonly AiId[]): ModelUsed | null {
  const all = AIS.filter((a) => keyed.includes(a.id)).flatMap((a) =>
    a.models.map((m) => ({ ai: a.id, aiName: a.name, id: m.id, name: m.name })),
  );
  return all.find((m) => m.id === chosen) ?? all[0] ?? null;
}

/** Whose key this is, by how it begins; null when that does not say. The longest beginning counts: "sk-ant-" before "sk-". */
export function whoseKey(key: string): Ai | null {
  const said = AIS.flatMap((ai) => ai.begins.map((b) => ({ ai, b })))
    .filter(({ b }) => key.startsWith(b))
    .sort((x, y) => y.b.length - x.b.length);
  return said[0]?.ai ?? null;
}

/** A key as it may be shown: how it begins, where that is known, and its last four letters. */
export function shownKey(ai: Ai, key: string): string {
  const begins = ai.begins.find((b) => key.startsWith(b)) ?? "";
  return `${begins}…${key.length >= begins.length + 12 ? key.slice(-4) : ""}`;
}

/** What went wrong with a key the last time it was used. */
export type KeyTrouble = "key" | "credit";

/** A key kept on this computer, as the window may know it. */
export type KeyKept = { shown: string; trouble: KeyTrouble | null };

/** Where this computer locks a key; null where it has no such place, and a key is refused. */
export type Safe = "keychain" | "windows" | "keyring" | null;

export type AiState = { keys: Partial<Record<AiId, KeyKept>>; safe: Safe };

/** Why an AI was not asked, or gave nothing to use. */
export type AiRefusal =
  | "no-key" // no key for any AI on this computer
  | "no-safe" // this computer has no safe place for a key
  | "locked" // the computer did not open the key it keeps
  | "not-a-key" // what was typed cannot be a key
  | "others-key" // a key of another AI
  | "key" // the AI does not take the key
  | "credit" // the key is right, and no credit is left
  | "busy" // too many requests, or too much asked of the AI just now
  | "model" // the key may not use this model
  | "offline" // the AI could not be reached
  | "slow" // it did not answer in time
  | "empty" // nothing in it to send
  | "too-long" // more text than is sent at once
  | "declined" // the AI would not do it
  | "cut" // its answer was cut off
  | "holds-key" // what would be sent holds something like a key or a password
  | "moved-on" // what was to be described is not as it was shown
  | "odd" // its answer cannot be used
  | "computer"; // the computer itself refused

export type AiResult<T> =
  | { ok: true; value: T }
  /** `ai`: the AI's name. `said`: its own words, where the reason is one MY.UX does not know. */
  | { ok: false; why: AiRefusal; ai?: string; said?: string };

/** The most characters sent at once. */
export const LONGEST = 20_000;
