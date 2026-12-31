import { expect, test } from "vitest";
import { comboOf } from "../../src/kit/keys";

// A KEY PRESS, READ: the same combination on every keyboard. Here Ctrl is the key for commands, as
// everywhere but on a Mac.

const pressed = (key: string, code: string, ctrlKey = true) =>
  comboOf({ key, code, ctrlKey, metaKey: false } as KeyboardEvent);

test("on a keyboard with letters of its own it is the Latin letter in the same place", () => {
  // Russian, Greek, Hebrew, Arabic
  for (const key of ["ы", "Ы", "σ", "ד", "س"]) expect(pressed(key, "KeyS"), key).toBe("mod+s");
  expect(pressed("л", "KeyK")).toBe("mod+k");
  expect(pressed("х", "BracketLeft")).toBe("mod+[");
  expect(pressed("ъ", "BracketRight")).toBe("mod+]");
  expect(pressed("ы", "KeyS", false)).toBe("s");
});

test("on one with Latin letters it is what the key writes, wherever it lies", () => {
  expect(pressed("s", "KeyS")).toBe("mod+s");
  expect(pressed("S", "KeyS")).toBe("mod+s");
  // Dvorak, French, Turkish, and a letter with a key of its own
  expect(pressed("s", "Semicolon")).toBe("mod+s");
  expect(pressed("a", "KeyQ")).toBe("mod+a");
  expect(pressed("ı", "KeyI")).toBe("mod+ı");
  expect(pressed("ü", "BracketLeft")).toBe("mod+ü");
  expect(pressed("ß", "KeyS")).toBe("mod+ß");
  // no letters at all
  expect(pressed("Escape", "Escape", false)).toBe("escape");
  expect(pressed("[", "Digit8")).toBe("mod+[");
});
