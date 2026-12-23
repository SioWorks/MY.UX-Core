import { colourOfName } from "@myux/kit";

/** A series' or a brain's own colour, light or dark as the window is. */
export const tint = (name: string) =>
  colourOfName(name)[document.documentElement.dataset.mode === "dark" ? "dark" : "light"];
