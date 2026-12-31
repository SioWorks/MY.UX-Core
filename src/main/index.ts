import { join } from "node:path";
import { app, BrowserWindow, nativeTheme, session } from "electron";
import iris from "../../palettes/iris.json";
import { openBridge } from "./bridge";
import { comesBack } from "./itself/again";
import { isWorkshop, setUpWorkshop } from "./itself/workshop";

// THE ENGINE. It starts the program, makes the window, and is the only half
// that may touch the computer. The window gets no rights of its own: no Node,
// a world of its own (context isolation), and Chromium's sandbox. It reaches
// the computer only through the bridge (`bridge.ts`, the preload).

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 640,
    minHeight: 400,
    show: false,
    title: "MY.UX",
    // The first palette's ground, light or dark as the computer is, so the window never flashes before its page is drawn.
    backgroundColor: nativeTheme.shouldUseDarkColors ? iris.dark.ground : iris.light.ground,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: join(import.meta.dirname, "../preload/index.cjs"),
    },
  });

  const devServer = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
  win.once("ready-to-show", () => (devServer ? comesBack(win) : win.show()));

  // The window opens no other windows and never leaves its own page.
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, url) => {
    if (url !== win.webContents.getURL()) event.preventDefault();
  });

  if (devServer) {
    void win.loadURL(devServer);
  } else {
    void win.loadFile(join(import.meta.dirname, "../renderer/index.html"));
  }
  return win;
}

function start(): void {
  app.enableSandbox();

  // A second start hands over to this one: its window comes to the front.
  app.on("second-instance", () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  void app.whenReady().then(() => {
    // On Linux, and on a Windows that cannot spell the computer's language itself, Chromium fetches a
    // dictionary from Google at its first start. No field here has its spelling looked at, and nothing
    // leaves this computer unasked. Said at every start: with none chosen, Electron chooses one again.
    session.defaultSession.setSpellCheckerLanguages([]);
    openBridge();
    createWindow();
    // in the Dock two copies carry the same sign
    if (isWorkshop()) app.dock?.setBadge("W");
    // On macOS a program stays running with no window; its Dock icon opens one again.
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}

// One copy of MY.UX at a time: two copies would read and write the same files
// in its own place, and neither would know of the other. The workshop has a
// place of its own, and so counts for itself.
setUpWorkshop();
if (app.requestSingleInstanceLock()) {
  start();
} else {
  app.quit();
}
