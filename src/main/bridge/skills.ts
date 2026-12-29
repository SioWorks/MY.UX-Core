import path from "node:path";
import { app, shell } from "electron";
import { CHANNEL } from "../../shared/bridge";
import { isSkillAi, type Toolbox } from "../../shared/skills";
import { Refused } from "../disk/guard";
import type { LastSeen } from "../notes/lastseen";
import {
  accountSets,
  aisHere,
  connectors,
  markOf,
  minded,
  notedAt,
  type Places,
  pluginsHere,
  plugsHere,
  switchPlugin,
  wantsIn,
} from "../skills/computer";
import { makeSkill, makeSkillsRoom, mySkills, skillsRoom, switchSkill } from "../skills/mine";
import { answer, aside, isText, withHome } from "./answers";

// SKILLS, PLUGS AND PLUGINS, asked for. This is the one place that looks outside the home for them,
// at the folders each AI keeps its own in, and it writes there one thing alone: the shortcut that
// switches one of the person's skills on.

/** Where an account of Claude keeps its connectors, and beside them its skills and plugins. */
const ACCOUNT_PAGE = "https://claude.ai/customize/connectors";

/** How long what lies outside the home is not asked for again: a few looks in a row are one. */
const HOLDS_MS = 5000;

const places = (): Places => {
  // a check says where to look, so that it never comes near a person's own
  const scratch = process.env.MYUX_PLACES;
  return scratch
    ? {
        own: scratch,
        apps: path.join(scratch, "apps"),
        bin: path.join(scratch, "bin", process.platform === "win32" ? "claude.exe" : "claude"),
      }
    : { own: app.getPath("home"), apps: app.getPath("appData") };
};

/** `seen`: how each note was last seen; one MY.UX made is known from the first. */
export function answerSkills(seen: LastSeen) {
  async function lookOutside(where: Places) {
    const [mind, account] = await Promise.all([minded(where), connectors(where)]);
    const [noted, here, plugins, sets, plugs] = await Promise.all([
      notedAt(where),
      aisHere(where),
      pluginsHere(where, mind, account),
      accountSets(where, mind, account),
      plugsHere(where, mind),
    ]);
    return {
      noted,
      here,
      mind,
      program: plugins.program,
      sets: [...plugins.sets, ...sets],
      // where a connector leads stays in here
      plugs: [...plugs, ...account.map(({ host: _, ...plug }) => plug)],
    };
  }
  let outside: { at: number; found: ReturnType<typeof lookOutside> } | null = null;

  /** The mark of what lies outside, as it was asked for last. */
  let mark: string | null = null;

  async function look(home: string, anew = false): Promise<Toolbox> {
    const where = places();
    if (anew) outside = null;
    if (!outside || Date.now() - outside.at > HOLDS_MS)
      outside = { at: Date.now(), found: lookOutside(where) };
    const { noted, here, mind, program, sets, plugs } = await outside.found;
    const names = plugs.map((p) => p.name);
    const mine = await mySkills(home, where.own, {
      wants: (text) => wantsIn(text, names),
      opened: (name) => mind.opened?.(name) ?? null,
    });
    return { mine, sets, plugs, here, noted, program };
  }

  answer(CHANNEL.skillsRoom, () => withHome(skillsRoom));
  answer(CHANNEL.skillsMakeRoom, () => withHome(makeSkillsRoom));
  answer(CHANNEL.skillsLook, (anew) => withHome((home) => look(home, anew === true)));
  answer(CHANNEL.skillsMark, async () => {
    const now = await markOf(places());
    // once something changed, the next look is a new one
    if (mark !== null && now !== mark) outside = null;
    mark = now;
    return now;
  });
  answer(CHANNEL.skillsMake, (name, line) => {
    if (!isText(name) || !isText(line)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const made = await makeSkill(home, name, line);
      void seen.wrote(home, made, null, "");
      return made;
    });
  });
  answer(CHANNEL.skillsSwitch, (folder, ai, on) => {
    if (!isText(folder) || !isSkillAi(ai)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      await switchSkill(home, places().own, folder, ai, on === true);
      return look(home);
    });
  });
  answer(CHANNEL.skillsPlugin, (id, on) => {
    if (!isText(id)) return { ok: false, reason: "name" };
    return withHome(async (home) => {
      const done = await switchPlugin(places(), id, on === true);
      outside = null;
      if (!done) throw new Refused("computer");
      return look(home);
    });
  });
  answer(CHANNEL.skillsAccount, async () => {
    await shell.openExternal(ACCOUNT_PAGE).catch(aside);
    return null;
  });
  return { look };
}
