import type { Bridge } from "../../src/shared/bridge";

// The window's checks hand code to the window to run; there, the bridge is `window.myux`.
declare global {
  interface Window {
    myux: Bridge;
  }
}
