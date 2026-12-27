// ON GITHUB'S MACHINES, loaded before the program's own code (`electron -r`): the window comes up as it
// does for a person, but does not hear the machine's own pointer. That one lies in the middle of the
// screen, and with several windows open there at once, every one that opens or closes tells those
// beneath that the pointer has left: a menu open under the check's own pointer would close. The check
// presses inside the page, past all of that.
const { BrowserWindow } = require("electron");

const { show } = BrowserWindow.prototype;
BrowserWindow.prototype.show = function showDeaf() {
  this.setIgnoreMouseEvents(true);
  return show.call(this);
};
