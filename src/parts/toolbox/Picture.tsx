import { KINDS } from "./box";
import { KIND } from "./Layers";
import { Sign } from "./signs";

// THE MODULE'S PICTURE: the layers, made up and small — the kinds, two skills of one, and what lies in it.

export function ToolboxPicture() {
  return (
    <div className="toolbox-picture" aria-hidden="true">
      <div className="toolbox-picture-kinds">
        {KINDS.map((kind) => (
          <span key={kind} data-kind={kind} data-now={kind === "skills" || undefined}>
            <span className="toolbox-sign">
              <Sign of={KIND[kind].sign} size={14} />
            </span>
            {KIND[kind].name}
          </span>
        ))}
      </div>
      <div className="toolbox-picture-layer" data-kind="skills">
        <span data-now>
          <i className="toolbox-key" data-opened="" />
          water-the-beds
        </span>
        <span>
          <i className="toolbox-key" />
          sow
        </span>
      </div>
      <div className="toolbox-picture-layer" data-kind="skills">
        <span data-now>
          <Sign of="file" size={14} />
          SKILL.md
        </span>
        <span>
          <Sign of="file" size={14} />
          BEDS.md
        </span>
      </div>
    </div>
  );
}
