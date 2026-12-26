import {
  Button,
  GITHUB_REFUSED,
  type GitHubRefusal,
  Panel,
  type SignedIn,
  usePart,
} from "@myux/kit";
import { useEffect, useRef, useState } from "react";

/** Signing in to GitHub: a one-time code, shown here and typed there; gh holds the sign-in, MY.UX sees no password. */
export function SignIn({
  why,
  onSignedIn,
  onClose,
}: {
  /** What is missing: the program, or the sign-in in it. */
  why: GitHubRefusal;
  onSignedIn: (now: SignedIn) => void;
  onClose: () => void;
}) {
  const { github: asked } = usePart();
  const [code, setCode] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      // gone from the page, nobody waits for the code any more
      void asked?.stopSignIn();
    };
  }, [asked]);
  if (!asked) return null;

  const begin = async () => {
    setBusy(true);
    setNo(null);
    setOpened(false);
    const said = await asked.signIn();
    if (!here.current) return;
    if (said.ok) setCode(said.value);
    const done = said.ok ? await asked.signedIn() : said;
    if (!here.current) return;
    setBusy(false);
    setCode(null);
    if (done.ok) onSignedIn(done.value);
    else if (done.reason !== "stopped") setNo(done.reason);
  };

  return (
    <Panel aria-label="Sign in to GitHub" className="github-add github-sign-in">
      {why === "no-gh" ? (
        <p>
          The sign-in is kept by GitHub's own program, gh, and it is not on this computer. It is
          free, and MY.UX sees no password.
        </p>
      ) : code ? (
        <>
          <output className="github-code" aria-label="The one-time code">
            {code}
          </output>
          <p>
            GitHub asks for this code. It is on your clipboard once the page opens: paste it there,
            and allow GitHub CLI. MY.UX goes on by itself.
          </p>
        </>
      ) : (
        <p>
          GitHub shows a page in your browser and asks for a one-time code. The sign-in is kept by
          GitHub's own program, gh. MY.UX sees no password.
        </p>
      )}
      <div className="github-do">
        {why === "no-gh" ? (
          <Button main onClick={() => void asked.ghPage()}>
            Get GitHub's program
          </Button>
        ) : code ? (
          <Button
            main
            onClick={() => {
              setOpened(true);
              void asked.signInPage();
            }}
          >
            {opened ? "Open the page again" : "Copy the code and open GitHub"}
          </Button>
        ) : (
          <Button main disabled={busy} onClick={() => void begin()}>
            {busy ? "Asking GitHub for a code" : "Sign in"}
          </Button>
        )}
        <Button onClick={onClose}>Cancel</Button>
      </div>
      {no && <p role="status">{GITHUB_REFUSED[no]}</p>}
    </Panel>
  );
}

/** Who is signed in; and the way out, asked first, for a terminal on this computer uses the same sign-in. */
export function Account({
  who,
  plain,
  onOut,
}: {
  who: string;
  /** This computer has no safe. */
  plain: boolean;
  onOut: () => void;
}) {
  const { github: asked } = usePart();
  const [asking, setAsking] = useState(false);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  if (!asked) return null;
  const out = async () => {
    const r = await asked.signOut();
    if (r.ok) onOut();
    else setNo(r.reason);
  };
  if (!asking)
    return (
      <span className="github-who">
        Signed in as {who}
        {plain && ". This computer has no safe, so gh keeps the sign-in in a plain file"}
        <Button className="github-quiet" onClick={() => setAsking(true)}>
          Sign out
        </Button>
      </span>
    );
  return (
    <span className="github-who" role="alertdialog" aria-label="Sign out">
      {no ? GITHUB_REFUSED[no] : "Git and a terminal on this computer are signed out too."}
      <Button className="github-quiet" main onClick={() => void out()}>
        Sign out
      </Button>
      <Button className="github-quiet" onClick={() => setAsking(false)}>
        Stay
      </Button>
    </span>
  );
}
