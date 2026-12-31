import { useEffect, useState } from "react";
import type { HomeState } from "../../shared/bridge";
import { FirstRun } from "./FirstRun";
import { myux } from "./myux";
import { Workbench } from "./workbench/Workbench";
import "./shell.css";

// THE SHELL: the window's frame for everything else. Until there is a home it
// holds the first run; with one, the workbench: the top bar, the deck, the parts.

export function Shell() {
  const [home, setHome] = useState<HomeState | null>(null);
  const [workshop, setWorkshop] = useState<boolean | null>(null);

  useEffect(() => {
    void myux.home.current().then(setHome);
    void myux.own.workshop().then(setWorkshop);
  }, []);

  // its my.ux.json could not be read: written again, the home opens by itself
  const waits = home?.state === "unreadable";
  useEffect(() => {
    if (!waits) return;
    return myux.choices.onChange(() => void myux.home.current().then(setHome));
  }, [waits]);

  useEffect(() => {
    const name = workshop ? "MY.UX Workshop" : "MY.UX";
    document.title = home?.state === "ready" ? `${name} — ${home.name}` : name;
  }, [home, workshop]);

  if (!home || workshop === null) return <main id="shell" className="shell" />;
  return (
    <main id="shell" className="shell" data-home={home.state} data-workshop={workshop || undefined}>
      {home.state === "ready" ? (
        <Workbench key={home.path} home={home.name} path={home.path} shown={home.shown} />
      ) : (
        <FirstRun home={home} onReady={setHome} />
      )}
    </main>
  );
}
