import type { Refusal } from "../shared/bridge";

// What a refusal of the core means, in plain words — said the same way by the shell and every part.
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
  bin: "The computer did not take it into the bin.",
  computer:
    "Your computer refused: a file is in use, the disk is full, or MY.UX may not write there.",
};
