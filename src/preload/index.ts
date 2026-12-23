import { contextBridge, ipcRenderer } from "electron";
import { type Bridge, CHANNEL, type Change } from "../shared/bridge";

// THE BRIDGE, the window's side: the list of requests, and nothing else. The
// window gets plain functions; Electron's own objects never cross.

const myux: Bridge = {
  home: {
    current: () => ipcRenderer.invoke(CHANNEL.homeCurrent),
    make: () => ipcRenderer.invoke(CHANNEL.homeMake),
    open: () => ipcRenderer.invoke(CHANNEL.homeOpen),
  },
  brains: {
    list: () => ipcRenderer.invoke(CHANNEL.brainsList),
    make: (name) => ipcRenderer.invoke(CHANNEL.brainsMake, name),
    holds: (name) => ipcRenderer.invoke(CHANNEL.brainsHolds, name),
    trash: (name) => ipcRenderer.invoke(CHANNEL.brainsTrash, name),
  },
  notes: {
    list: (brain) => ipcRenderer.invoke(CHANNEL.notesList, brain),
    read: (path) => ipcRenderer.invoke(CHANNEL.notesRead, path),
    save: (path, text, basedOn, why) =>
      ipcRenderer.invoke(CHANNEL.notesSave, path, text, basedOn, why),
    written: () => ipcRenderer.invoke(CHANNEL.notesWritten),
    accept: (paths) => ipcRenderer.invoke(CHANNEL.notesAccept, paths),
    all: () => ipcRenderer.invoke(CHANNEL.notesAll),
    search: (query) => ipcRenderer.invoke(CHANNEL.notesSearch, query),
    pointedFrom: (path) => ipcRenderer.invoke(CHANNEL.notesPointedFrom, path),
    makeFolder: (path) => ipcRenderer.invoke(CHANNEL.notesMakeFolder, path),
    move: (from, to) => ipcRenderer.invoke(CHANNEL.notesMove, from, to),
    trash: (path) => ipcRenderer.invoke(CHANNEL.notesTrash, path),
    foundation: () => ipcRenderer.invoke(CHANNEL.notesFoundation),
    makeFoundation: (why) => ipcRenderer.invoke(CHANNEL.notesMakeFoundation, why),
  },
  own: {
    read: () => ipcRenderer.invoke(CHANNEL.ownRead),
    seen: (names) => ipcRenderer.invoke(CHANNEL.ownSeen, names),
  },
  look: {
    choosePicture: () => ipcRenderer.invoke(CHANNEL.lookChoose),
    picture: (path) => ipcRenderer.invoke(CHANNEL.lookPicture, path),
  },
  choices: {
    read: () => ipcRenderer.invoke(CHANNEL.choicesRead),
    switchPart: (id, on) => ipcRenderer.invoke(CHANNEL.choicesSwitch, id, on),
    addModule: (id, added) => ipcRenderer.invoke(CHANNEL.choicesAdd, id, added),
    setLook: (look) => ipcRenderer.invoke(CHANNEL.choicesLook, look),
  },
  onChange: (listener) => {
    const hear = (_event: unknown, change: Change) => listener(change);
    ipcRenderer.on(CHANNEL.changed, hear);
    return () => {
      ipcRenderer.removeListener(CHANNEL.changed, hear);
    };
  },
};

contextBridge.exposeInMainWorld("myux", myux);
