import type { Bridge } from "../../shared/bridge";

// The bridge, as the window sees it: the one list of requests, put there by
// the preload. The window reaches nothing else of the computer.

declare global {
  interface Window {
    myux: Bridge;
  }
}

export const myux: Bridge = window.myux;
