// NEVER IN THE PERSON'S WAY: loaded before the program's own code (`electron -r`) when the checks
// run on a computer somebody works at. The program is not changed: when it shows its window, the
// window is shown without being woken, behind every other, seen through, and off the screen's side:
// the computer's own pointer, passing over it, would open what opens under a pointer. On a Mac a
// strip of it stays on the screen, and it is not in the Dock. The check presses and types inside the page,
// past all of that, and takes its pictures there.
const { app, BrowserWindow } = require("electron");

app.setActivationPolicy?.("accessory");

BrowserWindow.prototype.show = function show() {
  this.setOpacity(0);
  this.setIgnoreMouseEvents(true);
  this.showInactive();
  // on a Mac this puts it behind every other window
  this.blur();
  this.setPosition(-9000, 0);
};
BrowserWindow.prototype.focus = () => undefined;
