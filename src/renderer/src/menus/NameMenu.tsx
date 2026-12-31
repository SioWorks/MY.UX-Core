import { Button } from "@myux/kit";
import type { Brought, Here, Hindered, Newest, NotAsked, Told } from "../../../shared/update";
import { MARK } from "../bar/TopBar";

// MY.UX'S OWN MENU, at its name: the version that is here, and "Check for updates" — GitHub is
// asked only then. A newer one says what it brings, before "Update now" closes MY.UX for it; after
// an update the menu opens by itself and says what became of it.

const NOT_ASKED: Record<NotAsked, string> = {
  offline: "GitHub didn't answer. Try again later.",
  "no-git": "This needs git, and git isn't on this computer.",
};
const HINDERED: Record<Hindered, string> = {
  workshop: "This is the workshop. Releases don't go in here.",
  "no-copy":
    "This copy was downloaded without git, so it can't update itself. Get MY.UX again with git. Your home stays as it is.",
  changed: "Some of MY.UX's own files were changed by hand, and it doesn't overwrite those.",
  apart: "This copy has commits of its own. Bring in the new version with git.",
  "by-hand": "Start MY.UX with npm run dev, then it can update itself.",
};
type Failed = Extract<Told, { failed: string }>;
const FAILED: Record<Failed["failed"], string> = {
  changed: "Some of MY.UX's own files were changed by hand, so it didn't overwrite them.",
  apart: "This copy has commits of its own.",
  tools: "Its tools couldn't be updated.",
  broken: "It couldn't be built.",
  start: "It didn't start.",
};

/** What is known: asked for now, the newest version, or why not. */
export type Asked = "looking" | Newest | NotAsked | null;

export function NameMenu({
  here,
  asked,
  onLook,
  onUpdate,
  onPage,
}: {
  here: Here;
  asked: Asked;
  onLook: () => void;
  onUpdate: () => void;
  onPage: () => void;
}) {
  const newest = asked && typeof asked === "object" ? asked : null;
  const fresh = newest?.isNew ? newest : null;
  const { told } = here;
  const failed = !asked && told && "failed" in told ? told : null;
  const updated = !asked && told && "from" in told;
  const line = fresh
    ? `you have ${here.version}`
    : asked === "looking"
      ? "Asking GitHub"
      : newest
        ? "the newest version"
        : updated
          ? "up to date"
          : "the version you have";
  const why =
    typeof asked === "string" && asked !== "looking"
      ? NOT_ASKED[asked]
      : newest?.hindered && (fresh || newest.hindered === "workshop")
        ? HINDERED[newest.hindered]
        : failed && `${failed.wanted} wasn't installed. ${FAILED[failed.failed]}`;
  return (
    <>
      <div className="shell-version" aria-live="polite">
        <span className="shell-version-sign">{MARK}</span>
        <span>
          <b>{fresh ? fresh.version : here.version}</b>
          {fresh && <span className="mx-pill good">new</span>}
          <small>{line}</small>
        </span>
        {fresh && !fresh.hindered ? (
          <Button main onClick={onUpdate}>
            Update now
          </Button>
        ) : fresh?.hindered === "no-copy" ? (
          <Button onClick={onPage}>MY.UX on GitHub</Button>
        ) : (
          !fresh && (
            <Button main={!newest && !updated} disabled={asked === "looking"} onClick={onLook}>
              Check for updates
            </Button>
          )
        )}
      </div>
      {why && (
        <p className="shell-version-why" role="status">
          {why}
        </p>
      )}
      <Brings brought={fresh ? fresh.brings : updated ? here.brought : []} />
      {fresh && !fresh.hindered && (
        <p className="shell-version-note">
          MY.UX closes, installs the update and opens again. Your home isn't touched.
        </p>
      )}
    </>
  );
}

/** What came, by version; one alone needs no heading. */
function Brings({ brought }: { brought: Brought[] }) {
  if (!brought.length) return null;
  return (
    <div className="shell-version-brings">
      {brought.map(({ version, lines }) => (
        <section key={version} aria-label={`What ${version} brings`}>
          {brought.length > 1 && <h3>{version}</h3>}
          <ul>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
