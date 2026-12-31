import { Button, Panel } from "@myux/kit";
import { useState } from "react";
import type { HomeRefusal, HomeResult, HomeState } from "../../shared/bridge";
import { PageHead, TopBar } from "./bar/TopBar";
import { myux } from "./myux";

// THE FIRST RUN: asks one thing — where your work lives. It comes back when
// the home is gone: moved, deleted, a drive unplugged.

const SAID: Record<HomeRefusal, string | null> = {
  canceled: null,
  "not-empty":
    "There are other things in that folder already. Choose a new name or an empty folder.",
  "not-a-home": "That folder isn't a home. There's no my.ux.json in it.",
  newer: "That home was made by a newer MY.UX. Update MY.UX to open it.",
  unreadable:
    "MY.UX can't read the my.ux.json in that folder. Look for a git conflict in it, and open the home again when it's fixed.",
  computer: "Your computer refused. The disk is full, or MY.UX isn't allowed to write there.",
};

export function FirstRun({
  home,
  onReady,
}: {
  home: HomeState;
  onReady: (home: HomeState) => void;
}) {
  const [said, setSaid] = useState<string | null>(null);

  async function act(ask: () => Promise<HomeResult>) {
    setSaid(null);
    const result = await ask();
    if (result.ok) onReady(result.home);
    else setSaid(SAID[result.reason]);
  }

  return (
    <div className="shell-frame">
      <TopBar />
      <div className="shell-page">
        <PageHead
          label={
            home.state === "missing"
              ? "Home not found"
              : home.state === "unreadable"
                ? "Home not opened"
                : "First run"
          }
          title={
            home.state === "unreadable"
              ? "MY.UX can't read my.ux.json"
              : "Where should your work live?"
          }
        >
          {home.state === "unreadable" ? (
            <>
              The file is in your home at <code>{home.path}</code>. Git may have left a conflict in
              it, or it was cut off. MY.UX hasn't changed anything there. Fix the file or put an
              older version back, and your home opens by itself.
            </>
          ) : home.state === "missing" ? (
            <>
              Your home was at <code>{home.path}</code>, but it isn't there any more.
            </>
          ) : (
            "Everything you make in MY.UX goes into one folder, as plain files you can open and keep."
          )}
        </PageHead>
        <div className="first-run">
          <Panel label="Make" title="A new home" order={0}>
            <p>A new folder wherever you like, with brains/, parts/ and my.ux.json in it.</p>
            <Button main onClick={() => act(myux.home.make)}>
              Make a new home
            </Button>
          </Panel>
          <Panel label="Open" title="A home you have" order={1}>
            <p>
              A folder that already has my.ux.json in it, for example one you copied from another
              computer or cloned with git.
            </p>
            <Button onClick={() => act(myux.home.open)}>Open a home</Button>
          </Panel>
        </div>
        {said && (
          <p role="alert" className="shell-said">
            {said}
          </p>
        )}
      </div>
    </div>
  );
}
