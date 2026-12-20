import { AUTO, type Look, type Mode, PALETTES, shownMode, tokensOf } from "@myux/kit";
import { type ReactNode, useEffect, useRef, useState } from "react";

// THE LOOK, a dropdown at the top: light, dark, or as the computer is; the
// colour — Auto, from the picture, or one of the five palettes; and the
// picture behind, with two sliders, Soft and Quiet. The choice is
// kept in my.ux.json and travels with the home.

const stroke = { stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const };

const MODES: { mode: Mode; name: string; icon: ReactNode }[] = [
  {
    mode: "light",
    name: "Light",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="4" {...stroke} />
        <path
          d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"
          {...stroke}
        />
      </svg>
    ),
  },
  {
    mode: "dark",
    name: "Dark",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" {...stroke} />
      </svg>
    ),
  },
  {
    mode: "system",
    name: "As the computer",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" {...stroke} />
        <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
      </svg>
    ),
  },
];

/** The picture behind as the window shows it: its data, and the colour Auto takes from it. */
export type Pictured = { path: string; url: string; hue: number | null };

export function LookMenu({
  look,
  pictured,
  onLook,
  onChoosePicture,
}: {
  look: Look;
  pictured: Pictured | null;
  onLook: (change: Partial<Look>) => void;
  onChoosePicture: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mode = shownMode(look.mode);
  const shown = tokensOf(look, mode, pictured?.hue ?? null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const keys = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("mousedown", away);
      window.removeEventListener("keydown", keys);
    };
  }, [open]);

  return (
    <div className="shell-look" ref={box}>
      <button
        type="button"
        className="shell-cap shell-look-button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <span
          className="shell-swatch"
          style={{ background: `linear-gradient(155deg, ${shown.accent}, ${shown.accent2})` }}
        />
        Look
        <svg className="shell-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 9 6 6 6-6" {...stroke} />
        </svg>
      </button>
      {open && (
        <div className="shell-look-menu" role="dialog" aria-label="The look">
          <fieldset className="shell-look-section">
            <legend>Light or dark</legend>
            <div className="shell-look-modes">
              {MODES.map((m) => (
                <label key={m.mode} className="shell-look-mode" title={m.name}>
                  <input
                    type="radio"
                    name="mode"
                    className="mx-quiet"
                    checked={look.mode === m.mode}
                    onChange={() => onLook({ mode: m.mode })}
                  />
                  {m.icon}
                  {m.name}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="shell-look-section">
            <legend>Colour</legend>
            <div className="shell-look-swatches">
              <label className="shell-look-swatch auto" title="Auto — from the picture">
                <input
                  type="radio"
                  name="palette"
                  className="mx-quiet"
                  checked={look.palette === AUTO}
                  onChange={() => onLook({ palette: AUTO })}
                />
                <i />
                Auto
              </label>
              {PALETTES.map((p) => (
                <label key={p.id} className="shell-look-swatch" title={`${p.name} — ${p.idea}`}>
                  <input
                    type="radio"
                    name="palette"
                    className="mx-quiet"
                    checked={look.palette === p.id}
                    onChange={() => onLook({ palette: p.id })}
                  />
                  <i
                    style={{
                      background: `linear-gradient(155deg, ${p[mode].accent}, ${p[mode].accent2})`,
                    }}
                  />
                  {p.name}
                </label>
              ))}
            </div>
            {look.palette === AUTO && (
              <p className="shell-look-taken">
                {pictured?.hue != null ? (
                  <>
                    From the picture
                    <span className="shell-look-chip" style={{ background: shown.accent }} />
                    <span className="shell-look-chip" style={{ background: shown.accent2 }} />
                  </>
                ) : (
                  "Auto needs a picture with colour; until then, Iris."
                )}
              </p>
            )}
          </fieldset>
          <fieldset className="shell-look-section">
            <legend>Picture behind</legend>
            <div className="shell-look-picture">
              {pictured && <img src={pictured.url} alt="" />}
              <div className="shell-look-buttons">
                <button type="button" className="mx-button" onClick={onChoosePicture}>
                  {pictured ? "Choose another…" : "Choose a picture…"}
                </button>
                {pictured && (
                  <button
                    type="button"
                    className="mx-button"
                    onClick={() => onLook({ picture: null })}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {pictured && (
              <>
                <label className="shell-look-slider">
                  Soft
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={look.soft}
                    onChange={(e) => onLook({ soft: Number(e.target.value) })}
                  />
                  <small>{look.soft.toFixed(2).slice(1)}</small>
                </label>
                <label className="shell-look-slider">
                  Quiet
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={look.quiet}
                    onChange={(e) => onLook({ quiet: Number(e.target.value) })}
                  />
                  <small>{look.quiet.toFixed(2).slice(1)}</small>
                </label>
              </>
            )}
          </fieldset>
        </div>
      )}
    </div>
  );
}
