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
          GitHub's own program, gh, keeps your sign-in, and it isn't on this computer. It's free,
          and MY.UX never sees your password.
        </p>
      ) : code ? (
        <>
          <output className="github-code" aria-label="The one-time code">
            {code}
          </output>
          <p>
            GitHub asks for this code. When the page opens, it's already on your clipboard. Paste it
            there and allow GitHub CLI. MY.UX continues by itself.
          </p>
        </>
      ) : (
        <p>
          GitHub opens a page in your browser and asks for a one-time code. GitHub's own program,
          gh, keeps your sign-in. MY.UX never sees your password.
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
        {plain &&
          ". This computer has no safe place for it, so gh keeps your sign-in in a plain file"}
        <Button className="github-quiet" onClick={() => setAsking(true)}>
          Sign out
        </Button>
      </span>
    );
  return (
    <span className="github-who" role="alertdialog" aria-label="Sign out">
      {no ? GITHUB_REFUSED[no] : "This also signs out git and the terminal on this computer."}
      <Button className="github-quiet" main onClick={() => void out()}>
        Sign out
      </Button>
      <Button className="github-quiet" onClick={() => setAsking(false)}>
        {" "}
        Stay signed in{" "}
      </Button>
    </span>
  );
}
