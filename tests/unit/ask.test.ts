import { describe, expect, test } from "vitest";
import { ask, type Fetch, whyNot } from "../../src/main/ai/ask";
import type { AiId } from "../../src/shared/ai";

// ASKING AN AI, with a stand-in at the other end: each asked its own way, by its maker's shapes,
// thinking as little as its model can; the answer read out of each one's own form; every no told
// apart. No key here is one, and nothing is sent.

const KEY = "not-a-real-key";
const FORM = { type: "object", properties: { text: { type: "string" } } };
const question = (model: string) => ({ model, rules: "Correct.", text: "helo", form: FORM });

type Sent = { url: string; headers: Record<string, string>; body: Record<string, unknown> };
/** A stand-in: answers this, and keeps what it was sent. */
function standIn(came: unknown, status = 200) {
  const sent: Sent[] = [];
  const fetch: Fetch = async (url, init) => {
    sent.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)),
    });
    return new Response(typeof came === "string" ? came : JSON.stringify(came), { status });
  };
  return { fetch, sent };
}
const said = '{"text":"hello"}';
const answers: Record<AiId, unknown> = {
  claude: {
    stop_reason: "end_turn",
    content: [
      { type: "thinking", thinking: "" },
      { type: "text", text: said },
    ],
  },
  chatgpt: { choices: [{ finish_reason: "stop", message: { content: said, refusal: null } }] },
  gemini: {
    candidates: [
      {
        finishReason: "STOP",
        content: { parts: [{ thought: true, text: "hm" }, { text: said }] },
      },
    ],
  },
};

describe("asked", () => {
  test("Claude: its key in its own header, no thinking where the model allows it", async () => {
    const { fetch, sent } = standIn(answers.claude);
    expect(await ask("claude", KEY, question("claude-haiku-5-5"), fetch)).toEqual({
      ok: true,
      value: { text: "hello" },
    });
    await ask("claude", KEY, question("claude-opus-5-6"), fetch);
    const [haiku, opus] = sent;
    expect(haiku?.url).toBe("https://api.anthropic.com/v1/messages");
    expect(haiku?.headers["x-api-key"]).toBe(KEY);
    expect(haiku?.body).toMatchObject({
      system: "Correct.",
      messages: [{ role: "user", content: "helo" }],
      thinking: { type: "disabled" },
      output_config: { effort: "low", format: { type: "json_schema", schema: FORM } },
    });
    expect(opus?.body).not.toHaveProperty("thinking");
  });

  test("ChatGPT: its rules as the developer's words, thinking off or low", async () => {
    const { fetch, sent } = standIn(answers.chatgpt);
    expect(await ask("chatgpt", KEY, question("gpt-6-luna"), fetch)).toMatchObject({ ok: true });
    await ask("chatgpt", KEY, question("gpt-6.2-sol"), fetch);
    const [luna, sol] = sent;
    expect(luna?.url).toBe("https://api.openai.com/v1/chat/completions");
    expect(luna?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(luna?.body).toMatchObject({
      reasoning_effort: "none",
      messages: [
        { role: "developer", content: "Correct." },
        { role: "user", content: "helo" },
      ],
      response_format: { type: "json_schema", json_schema: { strict: true, schema: FORM } },
    });
    expect(sol?.body.reasoning_effort).toBe("low");
  });

  test("Gemini: its model in the address, its thoughts left out of the answer", async () => {
    const { fetch, sent } = standIn(answers.gemini);
    expect(await ask("gemini", KEY, question("gemini-3.5-flash-lite"), fetch)).toEqual({
      ok: true,
      value: { text: "hello" },
    });
    expect(sent[0]?.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    );
    // the key travels in a header, never in the address
    expect(sent[0]?.url).not.toContain(KEY);
    expect(sent[0]?.headers["x-goog-api-key"]).toBe(KEY);
  });
});

describe("no answer to use", () => {
  const why = async (ai: AiId, came: unknown) => {
    const r = await ask(ai, KEY, question("a-model"), standIn(came).fetch);
    return r.ok ? "ok" : r.why;
  };
  test("declined, or cut off, by each one's own word for it", async () => {
    expect(await why("claude", { stop_reason: "refusal", content: [] })).toBe("declined");
    expect(await why("claude", { stop_reason: "max_tokens", content: [] })).toBe("cut");
    const choice = (finish_reason: string, message: object) => ({
      choices: [{ finish_reason, message }],
    });
    expect(await why("chatgpt", choice("stop", { refusal: "No." }))).toBe("declined");
    expect(await why("chatgpt", choice("length", { content: '{"te' }))).toBe("cut");
    expect(await why("gemini", { promptFeedback: { blockReason: "SAFETY" } })).toBe("declined");
    expect(await why("gemini", { candidates: [{ finishReason: "MAX_TOKENS" }] })).toBe("cut");
  });
  test("a shape not known, or words that are no JSON", async () => {
    for (const ai of ["claude", "chatgpt", "gemini"] as const) {
      expect(await why(ai, {})).toBe("odd");
      expect(await why(ai, "<html>")).toBe("odd");
      expect(await why(ai, null)).toBe("odd");
    }
  });
  test("not reached, and too slow", async () => {
    const down: Fetch = () => Promise.reject(new TypeError("net::ERR_INTERNET_DISCONNECTED"));
    expect(await ask("claude", KEY, question("m"), down)).toEqual({ ok: false, why: "offline" });
    const never: Fetch = (_, init) =>
      new Promise((_, no) => {
        init.signal?.addEventListener("abort", () => no(init.signal?.reason));
      });
    expect(await ask("claude", KEY, question("m"), never, 20)).toEqual({ ok: false, why: "slow" });
  });
});

describe("why an AI said no", () => {
  test.each([
    // as each answered a made-up key on 23.12.2026
    [401, { error: { type: "authentication_error" } }, "key"],
    [401, { error: { code: "invalid_api_key" } }, "key"],
    [400, { error: { code: 400, details: [{ reason: "API_KEY_INVALID" }] } }, "key"],
    // as their pages say
    [403, { error: { type: "permission_error" } }, "key"],
    [402, { error: { type: "billing_error" } }, "credit"],
    [429, { error: { details: { error_code: "enforced_spend_limit_reached" } } }, "credit"],
    [429, { error: { code: "credit_balance_exhausted" } }, "credit"],
    [429, { error: { type: "rate_limit_error" } }, "busy"],
    [429, { error: { status: "RESOURCE_EXHAUSTED" } }, "busy"],
    [529, { error: { type: "overloaded_error" } }, "busy"],
    [503, null, "busy"],
    [404, { error: { code: "model_not_found" } }, "model"],
    [400, { error: { type: "invalid_request_error" } }, "odd"],
  ] as const)("%i %j is %s", (status, came, why) => {
    expect(whyNot(status, came)).toBe(why);
  });

  test("its own words come along, short, and never the key", async () => {
    const came = {
      error: { type: "invalid_request_error", message: `Bad ${KEY}\n ${"x".repeat(900)}` },
    };
    const r = await ask("claude", KEY, question("m"), standIn(came, 400).fetch);
    expect(r).toMatchObject({ ok: false, why: "odd" });
    const words = r.ok ? "" : (r.said ?? "");
    expect(words.startsWith("Bad … x")).toBe(true);
    expect(words.length).toBeLessThanOrEqual(240);
    expect(words).not.toContain(KEY);
  });
});
