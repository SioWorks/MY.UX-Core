import type { ReactNode } from "react";
import type { AiState, AiUse } from "../../../shared/ai";
import type { Choices } from "../../../shared/bridge";
import type { Opened } from "../bar/pointer";
import { type End, HOME_SIGN, type Tab, TopBar } from "../bar/TopBar";
import { API_SIGN, ApiLive, ApiMenu } from "../menus/ApiMenu";
import { HomeMenu } from "../menus/HomeMenu";
import { LookMenu, LookSign } from "../menus/LookMenu";
import { NameMenu } from "../menus/NameMenu";
import { DeckMenu, ModulesMenu, type Row } from "../menus/PlaceMenus";
import { YouMenu } from "../menus/YouMenu";
import { myux } from "../myux";
import type { useKeys } from "./useKeys";
import type { useLook } from "./useLook";
import { FITTING, type Fitting, firstPage, type useParts, type Where } from "./useParts";
import { useUpdate } from "./useUpdate";

// WHAT STANDS IN THE BAR: the person's picture, MY.UX's name, the deck, every part that is on and has
// pages, the modules; at its end the API, the look, the home — each with the menu it opens.

const line = {
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
/** The shell's own places' icons. */
const ICONS = {
  deck: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" {...line} />
    </svg>
  ),
  modules: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="2" {...line} />
      <rect x="13" y="13" width="7" height="7" rx="2" {...line} />
      <path d="M13 7.5h7M7.5 13v7" {...line} />
    </svg>
  ),
};

export function Bar({
  home,
  shown,
  choices,
  where,
  go,
  opened,
  onOpened,
  parts: { on, contexts, drawn },
  look: { pictured, chooseLook, you, chooseYou },
  keys: { keys, setKeys, models },
  onModel,
  tray,
}: {
  home: string;
  /** Where the home lies, as it is shown. */
  shown: string;
  choices: Choices;
  where: Where;
  go: (where: Where) => void;
  opened: Opened;
  onOpened: (opened: Opened) => void;
  parts: Pick<ReturnType<typeof useParts>, "on" | "contexts" | "drawn">;
  look: ReturnType<typeof useLook>;
  keys: { keys: AiState | null } & Pick<ReturnType<typeof useKeys>, "setKeys" | "models">;
  onModel: (use: AiUse, model: string) => void;
  /** While the deck is arranged: the tray, in place of the deck's menu. */
  tray?: ReactNode;
}) {
  const update = useUpdate(() => onOpened({ id: "itself", held: true }));
  const rowOf = (part: Fitting, lead: () => void): Row => ({
    id: part.card.id,
    name: part.card.name,
    icon: part.definition.icon,
    on: on.includes(part),
    go: lead,
  });
  const toModule = (id: string) => () => go({ to: "modules", id });

  const tabs: Tab[] = [
    {
      id: "deck",
      name: "Deck",
      icon: ICONS.deck,
      current: where.to === "deck",
      open: () => go({ to: "deck" }),
      menu: tray
        ? { label: "Arrange the deck", wide: "whole", content: tray }
        : {
            label: "Deck",
            content: (
              <DeckMenu
                rows={on.map((part) => ({
                  ...rowOf(part, () => contexts.get(part.card.id)?.open()),
                  now: drawn(part, part.definition.Now),
                }))}
              />
            ),
          },
    },
    ...on
      .filter((p) => p.definition.pages.length)
      .map((part) => {
        const { card, definition } = part;
        return {
          id: card.id,
          name: card.name,
          icon: definition.icon,
          current: where.to === "part" && where.id === card.id,
          open: () => go({ to: "part", id: card.id, page: firstPage(part) }),
          count: drawn(part, definition.Badge),
          menu: definition.Menu && { label: card.name, content: drawn(part, definition.Menu) },
        };
      }),
    {
      id: "modules",
      name: "Modules",
      icon: ICONS.modules,
      current: where.to === "modules",
      open: () => go({ to: "modules" }),
      menu: {
        label: "Modules",
        content: <ModulesMenu rows={FITTING.map((p) => rowOf(p, toModule(p.card.id)))} />,
      },
    },
  ];
  const ends: End[] = [
    {
      id: "api",
      name: "API",
      icon: API_SIGN,
      mark: <ApiLive keys={keys} />,
      menu: {
        label: "The API",
        wide: true,
        content: (
          <ApiMenu
            keys={keys}
            models={models}
            onKeys={setKeys}
            onModel={(use, model) => onModel(use, model)}
          />
        ),
      },
    },
    {
      id: "look",
      name: "Look",
      icon: <LookSign look={choices.look} hue={pictured?.hue ?? null} />,
      menu: {
        label: "The look",
        content: (
          <LookMenu
            look={choices.look}
            pictured={pictured}
            onLook={(change) => void chooseLook(change)}
            onChoosePicture={() => {
              void myux.look.choosePicture().then((r) => {
                if (r.ok && r.value) void chooseLook({ picture: r.value });
              });
            }}
          />
        ),
      },
    },
    {
      id: "home",
      name: home,
      icon: HOME_SIGN,
      menu: {
        label: "Home",
        content: <HomeMenu name={home} shown={shown} onClose={() => onOpened(null)} />,
      },
    },
  ];

  return (
    <TopBar
      tabs={tabs}
      ends={ends}
      you={{
        picture: you,
        menu: {
          label: "Your picture",
          content: (
            <YouMenu chosen={choices.profile} onChoose={(picture) => void chooseYou(picture)} />
          ),
        },
      }}
      itself={
        update.here
          ? {
              isNew: update.isNew,
              menu: {
                label: "MY.UX",
                content: (
                  <NameMenu
                    here={update.here}
                    asked={update.asked}
                    onLook={() => void update.look()}
                    onUpdate={() => void myux.update.now()}
                    onPage={() => void myux.update.page()}
                  />
                ),
              },
            }
          : undefined
      }
      opened={opened}
      onOpened={onOpened}
    />
  );
}
