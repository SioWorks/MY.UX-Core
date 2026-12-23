import { useEffect, useState } from "react";
import type { HomeState } from "../../shared/bridge";
import { FirstRun } from "./FirstRun";
import { myux } from "./myux";
import { Workbench } from "./Workbench";
import "./shell.css";

// THE SHELL: the window's frame for everything else. Until there is a home it
// holds the first run; with one, the workbench: the top bar, the deck, the parts.

export function Shell() {
  const [home, setHome] = useState<HomeState | null>(null);

  useEffect(() => {
    void myux.home.current().then(setHome);
  }, []);

  useEffect(() => {
    document.title = home?.state === "ready" ? `MY.UX — ${home.name}` : "MY.UX";
  }, [home]);

  if (!home) return <main id="shell" className="shell" />;
  return (
    <main id="shell" className="shell" data-home={home.state}>
      {home.state === "ready" ? (
        <Workbench key={home.path} home={home.name} path={home.path} />
      ) : (
        <FirstRun home={home} onReady={setHome} />
      )}
    </main>
  );
}
