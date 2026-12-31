import { expect, test } from "vitest";
import { newestOnly } from "../../src/renderer/src/workbench/newestOnly";

// ONE AT A TIME, AND THE NEWEST NEXT: how the look is written while a slider is pulled.

/** Something that sends, and is answered when the test says so. */
function sender() {
  const sent: number[] = [];
  const answers: { yes: () => void; no: () => void }[] = [];
  const { ask, hurry } = newestOnly((one: number) => {
    sent.push(one);
    return new Promise<string>((yes, no) =>
      answers.push({ yes: () => yes(`${one} is kept`), no: () => no(new Error(`${one} broke`)) }),
    );
  });
  return { sent, answers, ask, hurry };
}

test("a slider pulled across: the first is sent, and then the last", async () => {
  const { sent, answers, ask } = sender();
  const steps = Array.from({ length: 100 }, (_, i) => ask(i));
  expect(sent).toEqual([0]);
  answers[0]?.yes();
  await steps[0];
  expect(sent).toEqual([0, 99]);
  answers[1]?.yes();
  // whoever was overtaken is answered too, and told nothing
  const said = await Promise.all(steps);
  expect(said.slice(0, 99).every((one) => one === null)).toBe(true);
  expect(said[99]).toBe("99 is kept");
  // nothing on its way, the next goes at once
  const next = ask(100);
  expect(sent).toEqual([0, 99, 100]);
  answers[2]?.yes();
  expect(await next).toBe("100 is kept");
});

test("one that breaks holds up nothing", async () => {
  const { sent, answers, ask } = sender();
  const [first, second] = [ask(1), ask(2)];
  answers[0]?.no();
  await expect(first).rejects.toThrow("1 broke");
  expect(sent).toEqual([1, 2]);
  answers[1]?.yes();
  expect(await second).toBe("2 is kept");
});

test("the window closes: what waits goes at once, and only once", async () => {
  const { sent, answers, ask, hurry } = sender();
  const [first, second] = [ask(1), ask(2)];
  hurry();
  expect(sent).toEqual([1, 2]);
  for (const { yes } of answers) yes();
  expect(await Promise.all([first, second])).toEqual(["1 is kept", "2 is kept"]);
  expect(sent).toEqual([1, 2]);
});
