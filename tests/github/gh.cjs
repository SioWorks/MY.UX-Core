// A STAND-IN FOR gh, GitHub's own program: it answers from a folder of made-up answers, one file
// for each repository, and in gh's words where there is none. Started in place of the real one, so
// that no check asks GitHub, whoever is signed in on this computer.
const { spawnSync } = require("node:child_process");
const { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const path = require("node:path");

const folder = process.env.MADE_UP_ANSWERS;
const said = (name) =>
  process.argv.find((word) => word.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
/** What goes wrong in here is no answer of GitHub's: it is kept, and the check says it. Nobody left to hear the answer, for MY.UX was closed meanwhile, is nothing wrong. */
process.on("uncaughtExceptionMonitor", (error) => {
  if (error.code === "EPIPE") return;
  const asked = process.argv.slice(2).join(" ");
  appendFileSync(path.join(folder, "went-wrong"), `${asked}\n${error.stack}\n`);
});
/** The answer told for this, or null. */
const told = (of) => {
  appendFileSync(path.join(folder, "asked"), `${of}\n`);
  const file = path.join(folder, `${of.replaceAll("/", "+")}.json`);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
};

/** What of a repository a question is about, where it is not the repository itself. */
const about = (query) =>
  [
    ["annotations", "checks/"],
    ["mergeStateStatus", "requests/"],
    ["isPrerelease", "releases/"],
    ["on Tag", "tag/"],
    ["compare(headRef: $branch)", "since/"],
  ].find(([word]) => query.includes(word))?.[1] ?? "";

/** Whoever is not signed in is told so, in gh's words and with its own number for it. */
const signedOut = path.join(folder, "signed-out");
const [what, how] = process.argv.slice(2);

/** `gh auth login`: a code is said, and then it waits, until a check allows it or turns it down. */
function login() {
  appendFileSync(path.join(folder, "asked"), `${process.argv.slice(2).join(" ")}\n`);
  process.stderr.write("\n! First copy your one-time code: AB12-CD34\n");
  process.stderr.write(
    "Open this URL to continue in your web browser: https://github.com/login/device\n",
  );
  const timer = setInterval(() => {
    if (existsSync(path.join(folder, "turned-down"))) {
      clearInterval(timer);
      process.stderr.write("failed to authenticate via web browser: access_denied\n");
      process.exitCode = 1;
    } else if (existsSync(path.join(folder, "allowed"))) {
      clearInterval(timer);
      rmSync(signedOut, { force: true });
      process.stderr.write("\u2713 Authentication complete.\n\u2713 Logged in as garden\n");
    }
  }, 50);
}

/** `gh repo create`: a repository on the made-up GitHub, which lies beside the answers. */
function create() {
  const args = process.argv.slice(4);
  appendFileSync(path.join(folder, "asked"), `create ${args.join(" ")}\n`);
  const [name] = args;
  const place = path.join(folder, "..", "garden", `${name}.git`);
  if (existsSync(place)) {
    process.stderr.write(
      "GraphQL: Could not create repository: Name already exists on this account (createRepository)\n",
    );
    process.exitCode = 1;
    return;
  }
  const git = (input, ...words) => {
    const me = ["-c", "user.name=Someone", "-c", "user.email=someone@example.com"];
    const { status, stdout, stderr, error } = spawnSync("git", [...me, ...words], {
      encoding: "utf8",
      input,
      // on Windows each would open a window of its own: the window's check starts this without one
      windowsHide: true,
    });
    if (status !== 0) throw error ?? new Error(stderr);
    return stdout.trim();
  };
  git("", "init", "-q", "--bare", "-b", "main", place);
  if (args.includes("--add-readme")) {
    // made in place: a folder to work in would have to be deleted again, which Windows may refuse
    const inIt = (input, ...words) => git(input, "-C", place, ...words);
    const file = inIt(`# ${name}\n`, "hash-object", "-w", "--stdin");
    const tree = inIt(`100644 blob ${file}\tREADME.md\n`, "mktree");
    const commit = inIt("", "commit-tree", tree, "-m", "Initial commit");
    inIt("", "update-ref", "refs/heads/main", commit);
  }
  process.stdout.write(`https://github.com/garden/${name}\n`);
}

/** `gh run view --log-failed`: the lines a check wrote, as they were told; or that there are none. */
function job() {
  const id = process.argv.at(process.argv.indexOf("--job") + 1);
  const lines = told(`lines/${id}`);
  if (lines !== null) return process.stdout.write(lines);
  process.stderr.write("failed to get run log: log not found\n");
  process.exitCode = 1;
}
/**
 * `gh api --method`: one request about a repository, noted with all that was said with it. The files
 * of a proposal are told as they were made up; everything else is done, or, where words for it are
 * laid ready — "409 Head branch was modified" — refused with them. What GitHub says from then on may
 * be laid ready too: it holds once the request is done, and not before.
 */
function request() {
  const [verb, , , place, ...rest] = process.argv.slice(4);
  // said in the address's own way, or handed over beside it
  const said = rest.includes("--input")
    ? readFileSync(0, "utf8")
    : rest.filter((word) => word !== "-f").join(" ");
  appendFileSync(path.join(folder, "asked"), `${`${verb} ${place} ${said}`.trim()}\n`);
  const [, , , of = "", id = "", on = ""] = place.split(/[/?]/);
  const what = of === "actions" ? `again/${place.split("/").at(-2)}` : `${on || of}/${id}`;
  const no = told(what);
  if (verb === "GET") return process.stdout.write(no ?? "[]");
  if (no === null) {
    const then = path.join(folder, `then+${what.replaceAll("/", "+")}.json`);
    if (existsSync(then)) {
      for (const [name, answer] of Object.entries(JSON.parse(readFileSync(then, "utf8"))))
        writeFileSync(path.join(folder, `${name.replaceAll("/", "+")}.json`), answer);
      rmSync(then);
    }
    return process.stdout.write("{}");
  }
  const [, status = "403", words] = /^(?:(\d{3}) )?(.*)$/.exec(no);
  process.stdout.write(JSON.stringify({ message: words }));
  process.stderr.write(`gh: ${words} (HTTP ${status})\n`);
  process.exitCode = 1;
}

/** `gh auth logout`: nobody is signed in after it. */
function logout() {
  appendFileSync(path.join(folder, "asked"), `${process.argv.slice(2).join(" ")}\n`);
  writeFileSync(signedOut, "");
}

if (what === "auth" && how === "login") login();
else if (what === "auth" && how === "logout") logout();
else if (existsSync(signedOut)) {
  process.stderr.write("To get started with GitHub CLI, please run:  gh auth login\n");
  process.exitCode = 4;
} else if (what === "repo" && how === "create") create();
else if (what === "run" && how === "view") job();
else if (what === "api" && how === "--method") request();
else if (said("query").startsWith("query { viewer { login"))
  process.stdout.write(
    '{"data":{"viewer":{"login":"garden","name":"The Gardener","databaseId":7}}}',
  );
else if (said("query").includes("contributionCalendar"))
  // a year in which nothing was done, unless a check says so
  process.stdout.write(
    told("year") ??
      '{"data":{"viewer":{"contributionsCollection":{"contributionCalendar":{"totalContributions":0,"weeks":[]}}}}}',
  );
else if (said("n0")) {
  // forks held against their originals, each told of by itself; where one is missing gh hands on
  // the rest, and says no
  const data = {};
  for (let i = 0; said(`n${i}`); i++) {
    const news = told(`news/${said(`o${i}`)}/${said(`n${i}`)}`);
    data[`r${i}`] = news && JSON.parse(news).data.r0;
  }
  process.stdout.write(JSON.stringify({ data }));
  if (Object.values(data).includes(null)) process.exitCode = 1;
} else {
  // asked for a list it names no repository: a file for each page of one
  const starred = said("query").includes("starredRepositories");
  const asks = said("name")
    ? `${about(said("query"))}${said("owner")}/${said("name")}`
    : `${starred ? "starred" : "mine"}${said("after") && `/${said("after")}`}`;
  const answer = told(asks);
  if (answer) process.stdout.write(answer);
  // no tag is there, unless a check says so
  else if (asks.startsWith("tag/")) process.stdout.write('{"data":{"repository":{"ref":null}}}');
  // nobody has given a star, unless a check says so
  else if (asks === "starred")
    process.stdout.write(
      '{"data":{"viewer":{"login":"garden","list":{"pageInfo":{},"nodes":[]}}}}',
    );
  else {
    process.stderr.write(`gh: Could not resolve to a Repository with the name '${asks}'.\n`);
    process.exitCode = 1;
  }
}
