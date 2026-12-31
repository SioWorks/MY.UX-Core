import { Button } from "@myux/kit";
import { useState } from "react";
import { myux } from "../myux";

// THE HOME'S MENU, at the bar's end: its name, where it lies, and the way back to the start.
// Disconnected, this computer forgets where it is, and nothing in it is touched.

export function HomeMenu({
  name,
  shown,
  onClose,
}: {
  name: string;
  shown: string;
  onClose: () => void;
}) {
  const [asks, setAsks] = useState(false);
  const [going, setGoing] = useState(false);

  /** The window is loaded anew: nothing of this home is left in it. What was typed and not saved is kept as ever, for when the home is opened again. */
  async function disconnect() {
    setGoing(true);
    await myux.home.disconnect();
    window.location.reload();
  }

  return (
    <>
      <div className="shell-home-where">
        <span className="shell-home-name">{name}</span>
        <code>{shown}</code>
      </div>
      {asks ? (
        <>
          <p className="shell-home-ask">
            MY.UX goes back to the first screen and forgets where this home is.{" "}
            <strong>The folder and all its files stay.</strong>
          </p>
          <div className="shell-home-answers">
            <Button
              main
              className="shell-home-answer"
              disabled={going}
              onClick={() => void disconnect()}
            >
              Disconnect
            </Button>
            <Button
              autoFocus
              className="shell-home-answer quiet"
              disabled={going}
              onClick={onClose}
            >
              Keep
            </Button>
          </div>
        </>
      ) : (
        <div className="shell-home-answers">
          <Button className="shell-home-answer quiet" onClick={() => setAsks(true)}>
            Disconnect this home
          </Button>
        </div>
      )}
    </>
  );
}
