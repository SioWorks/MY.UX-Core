import { brainStyle } from "./Spine";
import { CLOSE_SIGN, FOLDER_SIGN, MORE_SIGN, NOTE_SIGN, OPEN_SIGN } from "./signs";

// Over a brain's tree: its name, a new note, a new folder, all folders closed or opened, and more.

export type Making = "note" | "folder" | null;

export function BrainHead({
  brain,
  dark,
  making,
  onMake,
  folders,
  opened,
  onFolders,
  onMore,
}: {
  brain: string;
  dark: boolean;
  /** What is being named, at the top of the brain. */
  making: Making;
  onMake: (what: Making) => void;
  folders: string[];
  opened: ReadonlySet<string>;
  onFolders: (open: Set<string>) => void;
  onMore: (at: { x: number; y: number }) => void;
}) {
  const someOpen = folders.some((p) => p.split("/").length === 3 && opened.has(p));
  return (
    <div className="desk-column-head">
      <h2 className="desk-brain-name" style={brainStyle(brain, dark)}>
        {brain}
      </h2>
      <span className="desk-column-tools">
        <button
          type="button"
          className="desk-icon-button"
          aria-label="New note"
          title={`New note in ${brain}`}
          aria-pressed={making === "note"}
          onClick={() => onMake("note")}
        >
          {NOTE_SIGN}
        </button>
        <button
          type="button"
          className="desk-icon-button"
          aria-label="New folder"
          title={`New folder in ${brain}`}
          aria-pressed={making === "folder"}
          onClick={() => onMake("folder")}
        >
          {FOLDER_SIGN}
        </button>
        {folders.length > 0 && (
          <button
            type="button"
            className="desk-icon-button"
            aria-label={someOpen ? "Close all folders" : "Open all folders"}
            title={someOpen ? "Close all folders" : "Open all folders"}
            onClick={() => onFolders(new Set(someOpen ? [] : folders))}
          >
            {someOpen ? CLOSE_SIGN : OPEN_SIGN}
          </button>
        )}
        <button
          type="button"
          className="desk-icon-button"
          aria-label={`Actions for the brain ${brain}`}
          title={`More for ${brain}`}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            onMore({ x: r.left, y: r.bottom + 4 });
          }}
        >
          {MORE_SIGN}
        </button>
      </span>
    </div>
  );
}
