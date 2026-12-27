import { existsSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

// Three builds, one for each part of the program:
//   main      the engine — the only part with rights on the computer
//   preload   the bridge — the one list of requests the window may make
//   renderer  the window — React, with no rights of its own
// A sandboxed window loads its preload only as CommonJS, hence .cjs.
//
// Parts take everything from "@myux/kit". "@myux/parts" is the list of parts
// built in: MY.UX's own, or — built with `--mode check` — those and the
// example parts its check uses.
export default defineConfig(({ mode }) => ({
  main: {},
  preload: {
    build: {
      rollupOptions: { output: { format: "cjs", entryFileNames: "[name].cjs" } },
    },
  },
  renderer: {
    resolve: {
      alias: {
        "@myux/kit": resolve("src/kit/index.ts"),
        "@myux/parts": resolve(mode === "check" ? "tests/parts/index.ts" : "src/parts/index.ts"),
      },
    },
    // Every font stays a file of its own: the window's safety rules (its CSP) refuse one packed into the page.
    build: { assetsInlineLimit: 0 },
    // the workshop is served beside the MY.UX that is used (`src/main/itself/workshop.ts`)
    server: { port: existsSync("WORKSHOP.md") ? 4761 : 4760, strictPort: true },
    plugins: [react()],
  },
}));
