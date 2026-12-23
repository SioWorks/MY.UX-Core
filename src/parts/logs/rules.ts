// THE RULES FOR LOGS, as the module writes them into a home: a note like any other, the
// person's to change. They are written as the person's own words to their AI — "I" is the
// person, "you" the AI — so they can stand as they are. An AI reads them before a session,
// brought in by AGENTS.md; what MY.UX itself does with logs (read.ts, newlog.ts, write.ts)
// keeps to the same rules. Every session reads them: a line more is paid for every time.

/** The note's name, at the top of the brain that holds the logs. */
export const RULES = "PROMPT LOGS.md";

/** A turn as the rules show it. Its number is put in here: written out, the release's guard takes it for a session's mark. */
const turn = (n: number, prompt: string, answer: string) =>
  `## Prompt ${n}:\n${prompt}\n### Answer ${n}:\n${answer}`;

export const RULES_TEXT = `# PROMPT LOGS

**My rules for writing our sessions down.** "I" is me, whose notes these are. "You" is the AI I work with.

- A **session** is one conversation between us. It may go on for days, and in more than one chat.
- A **log** is the file it is written down in: every prompt as I wrote it, every answer as you gave it.
- A **series** is what sessions belong to: a project, a book, a garden.

## Which log

I make a log with *New log* in MY.UX and tell you where it is. One session has one log.

If I have not given you a log, work without one: do not make one, and do not write into one from another session. If I ask you to make one, make it as described under *The file*.

## When I give you a log

1. Read \`AGENTS.md\` and what it brings in, if you have not yet; where there is none, \`CLAUDE.md\`.
2. Read \`READ FIRST.md\` in the folder of the series, if there is one, and the notes it names, in their order. It is my list: change it only if I ask you to.
3. Read the newest summary of the series, if there is one. Open older logs only to look something up.
4. Read the notes the log names at \`read:\`, if it has that line. They are for this session only.
5. **If the log has no answer yet, it is new.** Its title is only the first words of my prompt. Choose a better one, a few words that say what the session is about, and put it in both places: in the file's name, after the two dashes, and at \`title:\`. Then answer my first prompt, which is already there.
6. **If it has answers, we are going on.** Read it through and continue after the last one.

The message that gives you the log is not a prompt. Leave it out of the log.

## At every prompt

1. **Read the end of the log.** I may have written in it since.
2. **Put my prompt into the first empty slot after the last one written,** before you start on the answer. Word for word, my mistakes too. If I wrote it into the log myself, leave it as it is. If I only tell you to go on, answer the prompt that is waiting in the log.
3. **Write your answer into its slot, then give me the same answer in our conversation.** The whole answer, not a short version, and not the steps on the way to it. Say nothing about the log itself, unless something went wrong with it.
4. **Open the log again and look at what you wrote.** An edit can fail without saying so. The headings around it must still be there.

And always:

- **Change only the slot you are writing in.** What was said stands, mine and yours. A correction goes into a later turn.
- **Never write a password, a key or a token into a log,** even when my prompt holds one. Write \`[password left out]\` in its place.
- **A picture or a file** gets a short line in brackets that says what it shows.
- **A paragraph is one line.** Do not break it by hand.

## When I end a session

I say when a session ends. Do not end it yourself, and do not suggest it.

Then write a summary into the series' \`Summaries\` folder: what we decided, what was made and where it is, what is still open, what comes next. The next session starts from it, without having read the log. "I" is me there too, and "you" the AI. My last prompt and your answer to it go into the log like any other.

With its summary, a log counts as finished. Only if I ask, add a line under \`model:\` that says otherwise: \`state: finished\` for a session without a summary, \`state: ongoing\` for one we take up again.

## The file

An example, the third session of a series called *Garden Notes*. Its log and its summary, in the folder this note is in:

- \`Garden Notes/Prompt Logs/G.N.3 - Prompt Log - 24.03.2027 -- Where the beans go.md\`
- \`Garden Notes/Summaries/G.N.3 - Summary - 24.03.2027 -- Where the beans go.md\`

The name, piece by piece:

- **G.N** is the series: the first letter of each word of its folder's name, or other letters I chose. A last word *Log* is not counted, and one word in capitals stays whole: *LAB* is LAB. A series that has logs keeps the letters they have. No two series of my home have the same, in whichever brain, archived or not, in capitals or small: if another one has them already, take one more letter of the first word, *GA.N*.
- **3** is the session: one more than the highest number in the series. It never starts again.
- **24.03.2027** is the day the session began: day, month, year. The summary keeps it.
- **Where the beans go** is the title, after two dashes. None of \`: ? * " < > | / \\\` may be in it.

Change the title and nothing else: series, number, date and model stay as they are, and no log is ever renumbered.

Inside, the log looks like this:

\`\`\`markdown
---
tags: [log, g.n]
session: G.N.3
date: 24.03.2027
title: Where the beans go
model: the AI it began with
---

${turn(1, "Where do the beans go this year?\n", "Along the south wall, where it is warmest.\n")}
${turn(2, "", "")}\`\`\`

- **A line \`read:\`** stands under \`model:\` when I chose notes for this session alone: \`read: "[Seeds](../../Seeds.md)"\`.
- **Two hashes** before a prompt, **three** before an answer, then the number and a colon. MY.UX finds the turns by these lines, so write them nowhere else in a log, unless inside a code block.
- **A new log has forty empty slots.** Leave an empty slot as it is. When you write into the last one, add ten more after it.
- **Close every code block.** One left open hides every turn after it.

When I say a series is over, move its whole folder into a folder \`Archive\` beside the other series, and leave it as it is from then on.
`;
