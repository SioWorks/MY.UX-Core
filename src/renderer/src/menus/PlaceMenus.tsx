import { Entry, Heading } from "@myux/kit";
import type { ReactNode } from "react";

// THE MENUS OF THE SHELL'S OWN PLACES: the deck — how every module that is on stands now, in its
// own words — and the modules, those on and those there are to add. A press leads there.

export type Row = {
  id: string;
  name: string;
  icon?: ReactNode;
  /** How it stands. */
  now?: ReactNode;
  on: boolean;
  go: () => void;
};

const letter = (name: string) => <span className="shell-tab-letter">{name.slice(0, 1)}</span>;

export function DeckMenu({ rows }: { rows: Row[] }) {
  return (
    <>
      <Heading>Now</Heading>
      {rows.map(({ id, name, icon, now, go }) => (
        <Entry key={id} sign={icon ?? letter(name)} end={now} onClick={go}>
          {name}
        </Entry>
      ))}
    </>
  );
}

export function ModulesMenu({ rows }: { rows: Row[] }) {
  return (
    <>
      <Heading>In this home</Heading>
      {rows.map(({ id, name, icon, on, go }) => (
        <Entry
          key={id}
          sign={icon ?? letter(name)}
          end={on ? "on" : "not added"}
          tone={on ? "good" : undefined}
          onClick={go}
        >
          {name}
        </Entry>
      ))}
    </>
  );
}
