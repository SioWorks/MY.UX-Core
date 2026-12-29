// THE MODULE'S PICTURE: three shelves, made up and small — skills in one lane, plugs in the other, two
// of them brought together by a plugin.

const ROWS = [
  { name: "Mine", keys: 2, chips: [] },
  { name: "Garden", keys: 5, chips: ["weather", "shed"], plugin: true },
  { name: "Letters", keys: 3, chips: ["mail"], plugin: true },
];

export function ToolboxPicture() {
  return (
    <div className="toolbox-picture" aria-hidden="true">
      {ROWS.map(({ name, keys, chips, plugin }) => (
        <div key={name} className="toolbox-picture-shelf" data-plugin={plugin}>
          {name}
          <span className="toolbox-picture-lane">
            {Array.from({ length: keys }, (_, i) => `${name}${i}`).map((key, i) => (
              <i key={key} className="toolbox-key" data-opened={i === 1 ? "" : undefined} />
            ))}
          </span>
          <span className="toolbox-picture-lane">
            {chips.map((chip, i) => (
              <i key={chip} className="toolbox-chip" data-state={i ? "missing" : "ready"}>
                {chip}
              </i>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
