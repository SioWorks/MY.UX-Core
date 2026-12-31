// WHETHER A DICTIONARY IS FETCHED, loaded before the program's own code (`electron -r`): it can come
// right at the start, long before a check could ask. The check reads what was heard.
const { app } = require("electron");

globalThis.dictionaries = [];
app.on("session-created", (session) =>
  session.on("spellcheck-dictionary-download-begin", (_event, language) =>
    globalThis.dictionaries.push(language),
  ),
);
