import { Button } from "@myux/kit";
import type { Brought, Here, Hindered, Newest, NotAsked, Told } from "../../../shared/update";
import { MARK } from "../bar/TopBar";

// MY.UX'S OWN MENU, at its name: the version that is here, and "Check for updates" — GitHub is
// asked only then. A newer one says what it brings, before "Update now" closes MY.UX for it; after
// an update the menu opens by itself and says what became of it.

const NOT_ASKED: Record<NotAsked, string> = {
  offline: "GitHub did not answer. Try again later.",
  "no-git": "This needs git, and there is none on this computer.",
};
const HINDERED: Record<Hindered, string> = {
  workshop: "This is the workshop. What is released does not come into it.",
  "no-copy":
    "This copy was downloaded without git, so it cannot bring itself up to date. Get MY.UX anew with git. Your home stays as it is.",
  changed: "Files of this MY.UX were changed by hand. It writes nothing over them.",
  apart: "This copy went its own way. Bring the new version in with git.",
  "by-hand": "Start MY.UX with npm run dev, and it can bring itself up to date.",
};
type Failed = Extract<Told, { failed: string }>;
const FAILED: Record<Failed["failed"], string> = {
  changed: "Files of this MY.UX were changed by hand, and it wrote nothing over them.",
  apart: "This copy went its own way.",
  tools: "Its tools could not be renewed.",
  broken: "It could not be built.",
  start: "It did not start.",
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
        : failed && `${failed.wanted} was not put in place. ${FAILED[failed.failed]}`;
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
          <Button onClick={onPage}>Its page on GitHub</Button>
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
          MY.UX closes, brings itself up to date and opens again. Your home is not touched.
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
