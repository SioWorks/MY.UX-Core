import { describe, expect, test } from "vitest";
import { shareLook } from "../../src/kit/shared";

// ONE LOOK, SHARED: taken once for all that ask, one after the other, and never broken off for the next.

/** A look that ends when it is told to; `again` asks for one more. */
function held() {
  const ends: ((value: string | null) => void)[] = [];
  const parts: ((value: string) => void)[] = [];
  let again = () => {};
  let stopped = 0;
  const look = shareLook<string>(
    (soFar) => {
      parts.push(soFar);
      return new Promise((done) => ends.push(done));
    },
    (ask) => {
      again = ask;
      return () => void stopped++;
    },
  );
  /** Lets the one that is on end, and what waits for it go on. */
  const end = async (value: string | null) => {
    ends.at(-1)?.(value);
    await new Promise((done) => setTimeout(done, 0));
  };
  return {
    look,
    again: () => again(),
    end,
    parts,
    begun: () => ends.length,
    stopped: () => stopped,
  };
}

describe("one look for all", () => {
  test("asked for while one is on, it ends all the same, and one more follows", async () => {
    const { look, again, end, begun } = held();
    let told = 0;
    const stop = look.subscribe(() => told++);
    const other = look.subscribe(() => {});
    expect(begun()).toBe(1);
    // slower than it is asked for: each of these would have thrown away the one before
    for (let i = 0; i < 5; i++) again();
    expect(begun()).toBe(1);
    await end("first");
    expect([look.get(), told, begun()]).toEqual(["first", 1, 2]);
    await end("second");
    expect([look.get(), told, begun()]).toEqual(["second", 2, 2]);
    stop();
    other();
  });

  test("what is known so far is told; the same again, or nothing, is no news", async () => {
    const { look, again, end, parts, begun } = held();
    let told = 0;
    const stop = look.subscribe(() => told++);
    parts[0]?.("so far");
    expect([look.get(), told]).toEqual(["so far", 1]);
    await end("so far");
    again();
    await end(null);
    expect([look.get(), told, begun()]).toEqual(["so far", 1, 2]);
    stop();
  });

  test("left by the last of them it is not looked again, and what is known stays for the next", async () => {
    const { look, again, end, begun, stopped } = held();
    const stop = look.subscribe(() => {});
    again();
    stop();
    expect(stopped()).toBe(1);
    await end("known");
    expect([look.get(), begun()]).toEqual(["known", 1]);
    look.subscribe(() => {})();
    expect(begun()).toBe(2);
  });
});
