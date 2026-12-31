import { type Hit, nameOf, type PartNotes, shortcutLabel, useColoured } from "@myux/kit";
import { type Ref, useEffect, useState } from "react";
import { LOOKING } from "./signs";

// THE SEARCH through every brain: its field, and what it found in the tree's place.

export function useSearch(notes: PartNotes) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  // Search every brain, a moment after the typing stops.
  useEffect(() => {
    if (query.trim().length < 2) {
      setHits([]);
      return;
    }
    let on = true;
    const timer = setTimeout(() => {
      void notes.search(query).then((r) => on && r.ok && setHits(r.value));
    }, 200);
    return () => {
      on = false; // an answer that comes after a later question is let go
      clearTimeout(timer);
    };
  }, [notes, query]);

  return { query, setQuery, hits, searching: query.trim().length >= 2 };
}

export function SearchField({
  of: { query, setQuery },
  field,
}: {
  of: ReturnType<typeof useSearch>;
  field: Ref<HTMLInputElement>;
}) {
  return (
    <label className="desk-search">
      {LOOKING}
      <input
        ref={field}
        type="search"
        aria-label="Search all brains"
        placeholder="Search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setQuery("")}
      />
      <span className="mx-keys">{shortcutLabel("mod+k")}</span>
    </label>
  );
}

export function Found({
  hits,
  onOpen,
}: {
  hits: Hit[];
  onOpen: (path: string, line?: number) => void;
}) {
  const coloured = useColoured();
  return (
    <ul className="desk-tree desk-hits" aria-label="Found">
      {hits.map((hit) => (
        <li key={`${hit.path}:${hit.line}`}>
          <button
            type="button"
            className="desk-row"
            {...coloured(hit.path)}
            onClick={() => onOpen(hit.path, hit.line || undefined)}
          >
            <span className="desk-hit-note">
              {nameOf(hit.path)}
              <small>{hit.line ? `line ${hit.line}` : "in the name"}</small>
            </span>
            {hit.line > 0 && <span className="desk-hit-text">{hit.text}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
