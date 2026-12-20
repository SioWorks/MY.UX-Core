import type { Refusal } from "@myux/kit";

// What the Desk says when the core refuses something, in plain words.
export const REFUSED: Record<Refusal, string> = {
  "no-home": "There is no home folder.",
  outside: "That leads out of your home.",
  name: 'That name will not work on every system: leave out : ? * " < > | / \\, a dot at the start, and names like CON.',
  "not-a-note": "Only notes — .md files — open here.",
  "not-text": "That is not text.",
  "too-large": "That note is larger than 5 MB.",
  missing: "That is not there any more.",
  exists: "One of that name is already there.",
  "same-name": "One differing only in capitals is already there.",
  changed: "It changed on disk since it was opened.",
  "into-itself": "A folder cannot go inside itself.",
  "too-long": "That path would be longer than 200 characters.",
  "not-a-picture": "That is not a picture MY.UX can show.",
};
