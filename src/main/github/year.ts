import type { Year } from "../../shared/github";
import { NotFetched } from "./fetching";
import { askGh, ghHere, toGitHub } from "./github";

// THE PERSON'S YEAR on GitHub: for every day how much they did there, as GitHub counts it: commits,
// requests, what they looked at. In all their repositories, whether they are in this home or not.

const QUESTION = `query {
  viewer {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];

/** GitHub's answer, read; null for none. */
export function readYear(answer: string): Year | null {
  type Answer = {
    data?: {
      viewer?: {
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: number;
            weeks: {
              contributionDays: {
                date: string;
                contributionCount: number;
                contributionLevel: string;
              }[];
            }[];
          };
        };
      } | null;
    };
  };
  try {
    const all = (JSON.parse(answer) as Answer).data?.viewer?.contributionsCollection
      .contributionCalendar;
    if (!all) return null;
    return {
      count: all.totalContributions,
      days: all.weeks.flatMap((w) =>
        w.contributionDays.map((d) => ({
          day: d.date,
          count: d.contributionCount,
          level: Math.max(0, LEVELS.indexOf(d.contributionLevel)),
        })),
      ),
    };
  } catch {
    return null;
  }
}

/** How long an answer holds: a day's mark is no news of the minute. */
const HOLDS_MS = 15 * 60_000;

export function keepYear(findGh = ghHere, ask = askGh) {
  const hear = toGitHub(findGh, ask);
  let told: { at: number; year: Year } | null = null;
  return {
    async year(): Promise<Year> {
      if (told && Date.now() - told.at < HOLDS_MS) return told.year;
      const heard = await hear({ query: QUESTION, said: {} }, readYear);
      if ("why" in heard) throw new NotFetched(heard.why);
      told = { at: Date.now(), year: heard };
      return heard;
    },
    /** Somebody else is signed in: it is another's year. */
    forget(): void {
      told = null;
    },
  };
}
