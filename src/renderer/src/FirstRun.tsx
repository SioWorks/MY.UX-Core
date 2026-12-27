import { Button, Panel } from "@myux/kit";
import { useState } from "react";
import type { HomeRefusal, HomeResult, HomeState } from "../../shared/bridge";
import { PageHead, TopBar } from "./bar/TopBar";
import { myux } from "./myux";

// THE FIRST RUN: asks one thing — where your work lives. It comes back when
// the home is gone: moved, deleted, a drive unplugged.

const SAID: Record<HomeRefusal, string | null> = {
  canceled: null,
  "not-empty": "That folder already holds other things. Choose a new name, or an empty folder.",
  "not-a-home": "That folder is not a home: it holds no my.ux.json.",
  newer: "That home was made by a newer MY.UX. Update MY.UX to open it.",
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
          label={home.state === "missing" ? "Home missing" : "First run"}
          title="Where your work lives"
        >
          {home.state === "missing" ? (
            <>
              Your home was at <code>{home.path}</code>. It is not there now.
            </>
          ) : (
            "One folder holds everything you make in MY.UX, as plain files you can open and keep."
          )}
        </PageHead>
        <div className="first-run">
          <Panel label="Make" title="A new home" order={0}>
            <p>A new folder, where you choose, with brains/, parts/ and my.ux.json inside it.</p>
            <Button main onClick={() => act(myux.home.make)}>
              Make a new home
            </Button>
          </Panel>
          <Panel label="Open" title="A home you have" order={1}>
            <p>
              A folder that already holds my.ux.json — copied from another computer, or cloned with
              git.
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
