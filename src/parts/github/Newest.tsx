import { Button, type GitHubRefusal, type GitHubResult, type Standing, usePart } from "@myux/kit";
import { useState } from "react";

/** Gets what is new on GitHub into the repository here. */
export function Newest({
  name,
  main,
  onStanding,
  onNo,
}: {
  name: string;
  main?: boolean;
  onStanding: (standing: GitHubResult<Standing>) => void;
  /** Why it was refused; null, when it is begun and when it was not. */
  onNo: (no: GitHubRefusal | null) => void;
}) {
  const { github: asked } = usePart();
  const [getting, setGetting] = useState(false);
  if (!asked) return null;
  const get = async () => {
    setGetting(true);
    onNo(null);
    const r = await asked.newest(name);
    onNo(r.ok || r.reason === "stopped" ? null : r.reason);
    // refused, it still stands somewhere: GitHub was asked on the way
    onStanding(r.ok ? r : await asked.stand(name));
    setGetting(false);
  };
  return (
    <Button main={main} disabled={getting} onClick={() => void get()}>
      {getting ? "Getting the newest" : "Get the newest"}
    </Button>
  );
}
