import type { AiId, AiRefusal } from "../../shared/ai";

// ASKING AN AI: one question, one answer in a fixed form, over its maker's own address — each AI
// asked its own way, all giving the same back. Nothing here keeps a key, a text or an answer.
// The shapes are the makers' own, as their pages stood on 23.12.2026 (docs/the-ai.md).

export type Question = {
  model: string;
  /** What the AI is told to do. */
  rules: string;
  text: string;
  /** The answer's form, a JSON schema. */
  form: object;
};

export type Answer = { ok: true; value: unknown } | { ok: false; why: AiRefusal; said?: string };

type Read = { text: string } | { why: "declined" | "cut" | "odd" };
type Way = {
  url(question: Question): string;
  headers(key: string): Record<string, string>;
  body(question: Question): object;
  /** The answer's text, taken out of what came back. */
  read(came: unknown): Read;
};

/** Room for the longest text sent, twice over. */
const MOST = 16_000;

/** A place inside what came back, or undefined: nothing about its shape is taken for granted. */
function at(value: unknown, ...way: (string | number)[]): unknown {
  let now = value;
  for (const step of way) {
    if (typeof now !== "object" || now === null) return undefined;
    now = (now as Record<string | number, unknown>)[step];
  }
  return now;
}
const listAt = (value: unknown, ...way: (string | number)[]): unknown[] => {
  const found = at(value, ...way);
  return Array.isArray(found) ? found : [];
};
const joined = (parts: unknown[]): Read => {
  const text = parts.map((p) => at(p, "text")).filter((t) => typeof t === "string");
  return text.length ? { text: text.join("") } : { why: "odd" };
};

// A correction needs no thinking: each model thinks as little as it can. Not every model lets it be
// switched off — Sonnet 5.6, Opus 5.6 and GPT-6.2 Sol refuse a request that tries.
const WITHOUT_THINKING = new Set(["claude-haiku-5-5", "gpt-6-luna"]);

const WAYS: Record<AiId, Way> = {
  claude: {
    url: () => "https://api.anthropic.com/v1/messages",
    headers: (key) => ({ "x-api-key": key, "anthropic-version": "2026-10-21" }),
    body: ({ model, rules, text, form }) => ({
      model,
      max_tokens: MOST,
      system: rules,
      messages: [{ role: "user", content: text }],
      output_config: { effort: "low", format: { type: "json_schema", schema: form } },
      ...(WITHOUT_THINKING.has(model) ? { thinking: { type: "disabled" } } : {}),
    }),
    read: (came) => {
      const ended = at(came, "stop_reason");
      if (ended === "refusal") return { why: "declined" };
      if (ended === "max_tokens") return { why: "cut" };
      return joined(listAt(came, "content").filter((b) => at(b, "type") === "text"));
    },
  },
  chatgpt: {
    url: () => "https://api.openai.com/v1/chat/completions",
    headers: (key) => ({ authorization: `Bearer ${key}` }),
    body: ({ model, rules, text, form }) => ({
      model,
      max_completion_tokens: MOST,
      reasoning_effort: WITHOUT_THINKING.has(model) ? "none" : "low",
      messages: [
        { role: "developer", content: rules },
        { role: "user", content: text },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "answer", strict: true, schema: form },
      },
    }),
    read: (came) => {
      const choice = at(came, "choices", 0);
      const ended = at(choice, "finish_reason");
      if (at(choice, "message", "refusal") || ended === "content_filter")
        return { why: "declined" };
      if (ended === "length") return { why: "cut" };
      const text = at(choice, "message", "content");
      return typeof text === "string" ? { text } : { why: "odd" };
    },
  },
  gemini: {
    url: ({ model }) =>
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    headers: (key) => ({ "x-goog-api-key": key }),
    body: ({ rules, text, form }) => ({
      systemInstruction: { parts: [{ text: rules }] },
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: {
        maxOutputTokens: MOST,
        responseMimeType: "application/json",
        responseJsonSchema: form,
        thinkingConfig: { thinkingLevel: "MINIMAL" },
      },
    }),
    read: (came) => {
      const first = at(came, "candidates", 0);
      const ended = at(first, "finishReason");
      if (at(came, "promptFeedback", "blockReason")) return { why: "declined" };
      if (ended === "MAX_TOKENS") return { why: "cut" };
      if (ended !== undefined && ended !== "STOP") return { why: "declined" };
      return joined(listAt(first, "content", "parts").filter((p) => at(p, "thought") !== true));
    },
  },
};

/** Codes that say no credit is left, where the status alone does not: a 429 is "too many" as well. */
const NO_CREDIT = new Set([
  "enforced_spend_limit_reached",
  "credit_balance_exhausted",
  "insufficient_quota",
  "payment_required",
]);

/** Why an AI said no, by its status and its own code. */
export function whyNot(status: number, came: unknown): AiRefusal {
  const codes = [
    at(came, "error", "code"),
    at(came, "error", "type"),
    at(came, "error", "details", "error_code"),
    ...listAt(came, "error", "details").map((d) => at(d, "reason")),
  ];
  if (status === 402 || codes.some((c) => NO_CREDIT.has(String(c)))) return "credit";
  if (status === 401 || status === 403 || codes.includes("API_KEY_INVALID")) return "key";
  if (status === 404) return "model";
  if (status === 429 || status >= 500) return "busy";
  return "odd";
}

/** The AI's own words on what went wrong, short, and never with the key in them. */
function saidIn(came: unknown, key: string): string | undefined {
  const said = at(came, "error", "message");
  if (typeof said !== "string") return undefined;
  return said.split(key).join("…").replace(/\s+/g, " ").slice(0, 240);
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Asks one AI one question; the answer is read as JSON in the form asked for. */
export async function ask(
  ai: AiId,
  key: string,
  question: Question,
  fetch: Fetch,
  patience = 60_000,
): Promise<Answer> {
  const way = WAYS[ai];
  let status: number;
  let raw: string;
  try {
    const response = await fetch(way.url(question), {
      method: "POST",
      headers: { "content-type": "application/json", ...way.headers(key) },
      body: JSON.stringify(way.body(question)),
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(patience),
    });
    status = response.status;
    raw = await response.text();
  } catch (error) {
    return { ok: false, why: (error as Error)?.name === "TimeoutError" ? "slow" : "offline" };
  }
  let came: unknown = null;
  try {
    came = JSON.parse(raw);
  } catch {
    // not the AI's own answer: the status alone speaks
  }
  if (status < 200 || status >= 300)
    return { ok: false, why: whyNot(status, came), said: saidIn(came, key) };
  const read = way.read(came);
  if ("why" in read) return { ok: false, why: read.why };
  try {
    return { ok: true, value: JSON.parse(read.text) as unknown };
  } catch {
    return { ok: false, why: "odd" };
  }
}
