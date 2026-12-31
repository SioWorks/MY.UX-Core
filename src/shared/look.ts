import type { Look } from "./bridge";

// THE FIRST LOOK, of a home that has chosen none: the engine reads it into the choices, and the window
// lays it before it has read them.
export const FIRST_LOOK: Look = {
  palette: "iris",
  mode: "system",
  picture: null,
  soft: 0.25,
  quiet: 0.45,
};
