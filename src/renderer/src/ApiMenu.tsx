import { AI_REFUSED, Button, Field, Pill, Select } from "@myux/kit";
import { type FormEvent, useState } from "react";
import {
  AIS,
  type Ai,
  type AiState,
  type AiUse,
  type KeyTrouble,
  type ModelUsed,
  type Safe,
  USES,
} from "../../shared/ai";
import { Dropdown } from "./Dropdown";
import { myux } from "./myux";

// THE API, a dropdown at the top: a key for each AI — added, tried, shown by its beginning and its
// end, removed — and what in MY.UX uses them, each with the model it asks. The keys stay on this
// computer; the models chosen travel with the home, in my.ux.json.

const WHERE: Record<Exclude<Safe, null>, string> = {
  keychain: "Locked by this Mac’s keychain, not in your home",
  windows: "Locked by Windows on this computer, not in your home",
  keyring: "Locked by this computer’s keyring, not in your home",
};

const TROUBLE: Record<KeyTrouble, string> = { key: "Not taken", credit: "No credit" };

export function ApiMenu({
  keys,
  models,
  open,
  onOpen,
  onKeys,
  onModel,
}: {
  keys: AiState | null;
  /** The model each use asks now; null while there is no key. */
  models: Partial<Record<AiUse, ModelUsed | null>>;
  open: boolean;
  onOpen: (open: boolean) => void;
  onKeys: (keys: AiState) => void;
  onModel: (use: AiUse, model: string) => void;
}) {
  const [adding, setAdding] = useState<string | null>(null);
  const kept = Object.values(keys?.keys ?? {});
  const live = kept.some((k) => !k.trouble) ? "" : " needs";
  const withKey = AIS.filter((ai) => keys?.keys[ai.id]);

  return (
    <Dropdown
      name="API"
      label="The API"
      wide
      icon={
        <span className="shell-api-icon">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
            <path
              d="M12.5 15a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0m-1.2-3.3 8.2-8.2M16 7l3 3"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      }
      mark={kept.length > 0 && <i className={`shell-api-live${live}`} aria-hidden="true" />}
      open={open}
      onOpen={(to) => {
        setAdding(null);
        onOpen(to);
      }}
    >
      <fieldset className="shell-drop-section">
        <legend>Keys</legend>
        {AIS.map((ai) => {
          const key = keys?.keys[ai.id];
          return (
            <div key={ai.id}>
              <div className={`shell-api-key${key ? " there" : ""}`}>
                <span className="shell-api-sign" aria-hidden="true">
                  {ai.sign}
                </span>
                <span>
                  {ai.name}
                  {key && <code>{key.shown}</code>}
                </span>
                <span className="shell-api-end">
                  {key && (
                    <>
                      <Pill tone={key.trouble ? "needs" : "good"}>
                        {key.trouble ? TROUBLE[key.trouble] : "Works"}
                      </Pill>
                      <button
                        type="button"
                        className="shell-api-remove"
                        aria-label={`Remove the key for ${ai.name}`}
                        title="Remove the key"
                        onClick={() =>
                          void myux.ai.removeKey(ai.id).then((r) => r.ok && onKeys(r.value))
                        }
                      >
                        ×
                      </button>
                    </>
                  )}
                  {!key && adding !== ai.id && (
                    <Button
                      disabled={!keys?.safe}
                      aria-label={`Add a key for ${ai.name}`}
                      onClick={() => setAdding(ai.id)}
                    >
                      Add a key
                    </Button>
                  )}
                </span>
              </div>
              {!key && adding === ai.id && (
                <AddKey
                  ai={ai}
                  onKeys={(now) => {
                    setAdding(null);
                    onKeys(now);
                  }}
                />
              )}
            </div>
          );
        })}
        {keys && (
          <p className="shell-api-where">
            {keys.safe ? WHERE[keys.safe] : AI_REFUSED["no-safe"]("")}
          </p>
        )}
      </fieldset>
      <fieldset className="shell-drop-section">
        <legend>What uses them</legend>
        {USES.map((use) => (
          <div key={use.id} className="shell-api-use">
            <span>
              {use.name}
              <small>{use.what}</small>
            </span>
            <Select
              aria-label={`The model for ${use.name}`}
              disabled={!withKey.length}
              value={models[use.id]?.id ?? ""}
              onChange={(e) => onModel(use.id, e.target.value)}
            >
              {!withKey.length && <option value="">Add a key first</option>}
              {withKey.map((ai) => (
                <optgroup key={ai.id} label={ai.name}>
                  {ai.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </div>
        ))}
      </fieldset>
    </Dropdown>
  );
}

/** A key typed in, tried with its AI, and kept when it is taken; what was typed stands when it is not. */
function AddKey({ ai, onKeys }: { ai: Ai; onKeys: (keys: AiState) => void }) {
  const [typed, setTyped] = useState("");
  const [trying, setTrying] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  const add = async (e: FormEvent) => {
    e.preventDefault();
    setTrying(true);
    setNo(null);
    const r = await myux.ai.addKey(ai.id, typed);
    setTrying(false);
    if (r.ok) onKeys(r.value);
    else
      setNo(
        [AI_REFUSED[r.why](r.ai ?? ai.name), r.why === "odd" && r.said].filter(Boolean).join(" "),
      );
  };
  return (
    <form className="shell-api-add" onSubmit={(e) => void add(e)}>
      <Field
        type="password"
        autoFocus
        autoComplete="off"
        aria-label={`The key for ${ai.name}`}
        placeholder="Paste the key"
        readOnly={trying}
        value={typed}
        onChange={(e) => {
          setTyped(e.target.value);
          setNo(null);
        }}
      />
      <Button main type="submit" disabled={trying || !typed.trim()}>
        {trying ? "Trying" : "Add"}
      </Button>
      {no && (
        <p className="shell-api-no" role="status">
          {no}
        </p>
      )}
      {ai.note && <p className="shell-api-note">{ai.note}</p>}
      <button
        type="button"
        className="shell-api-get"
        onClick={() => void myux.ai.keysPage(ai.id)}
      >{`Get a key from ${ai.maker} ↗`}</button>
    </form>
  );
}
