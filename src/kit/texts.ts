// THE TEXTS a right-click finds. A field that does more than hold words — a prompt with its
// corrections, the Desk's editor — says here how it is read and written; any other field, and what
// is only read, the core reads by itself (`TextMenu.tsx`).

export type TextOwner = {
  /** The words, as they are written. */
  text(): string;
  /** Only read: copied, never pasted into or corrected. */
  still(): boolean;
  /** Where in the words a point of the window lies; null when it lies in none. */
  at(x: number, y: number): number | null;
  /** What is chosen: from where to where; the same place twice is the cursor. */
  chosen(): [number, number];
  /** Chooses, or puts the cursor there; the keys go to it. */
  choose(from: number, to: number): void;
  /** Where these words stand in the window. */
  places(from: number, to: number): DOMRect[];
  /** As much of the window as it is seen in. */
  frame(): DOMRect;
  /** Puts words in the place of these, as if typed: it can be undone. */
  put(words: string, from: number, to: number): void;
  /** Has these words corrected; left out where there is nothing to correct. */
  correct?(from: number, to: number): void;
};

const owners = new WeakMap<Element, TextOwner>();

/** Says how the text in this element is read and written; gives the way to take it back. */
export function ownText(element: Element, owner: TextOwner): () => void {
  owners.set(element, owner);
  return () => void owners.delete(element);
}

/** The owner of the text an element lies in, if one said so. */
export function ownerOf(element: Element | null): TextOwner | null {
  for (let e = element; e; e = e.parentElement) {
    const owner = owners.get(e);
    if (owner) return owner;
  }
  return null;
}

export type TextField = HTMLTextAreaElement | HTMLInputElement;

/** The inputs that hold words; a tick, a slider and a colour hold none. */
const WORDS = new Set(["text", "search", "password", "url", "email", "tel", ""]);
export const isTextField = (e: Element | null): e is TextField =>
  e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && WORDS.has(e.type));

/** Any field of words, as the browser itself reads and writes it. */
export function fieldOwner(field: TextField): TextOwner {
  return {
    text: () => field.value,
    still: () => field.readOnly || field.disabled,
    at(x, y) {
      const caret = document.caretPositionFromPoint?.(x, y);
      if (caret?.offsetNode === field) return caret.offset;
      return field.selectionStart;
    },
    chosen: () => [field.selectionStart ?? 0, field.selectionEnd ?? 0],
    choose(from, to) {
      field.focus({ preventScroll: true });
      field.setSelectionRange(from, to);
    },
    // a field of one line is shown whole; a longer one says itself where its words stand
    places: () => [field.getBoundingClientRect()],
    frame: () => field.getBoundingClientRect(),
    put(words, from, to) {
      field.focus({ preventScroll: true });
      field.setSelectionRange(from, to);
      // the one way that keeps the field's own undo, and that React hears of
      document.execCommand("insertText", false, words);
    },
  };
}

/** The paragraph at a place, which is a line of the text: from where to where, without the space at its ends. Nothing on an empty line. */
export function paragraphAt(text: string, at: number): [number, number] {
  let from = text.lastIndexOf("\n", at - 1) + 1;
  let to = text.indexOf("\n", at);
  if (to < 0) to = text.length;
  while (from < to && /\s/.test(text[from] ?? "")) from++;
  while (to > from && /\s/.test(text[to - 1] ?? "")) to--;
  return [from, to];
}
