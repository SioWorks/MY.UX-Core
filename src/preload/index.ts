import { contextBridge, ipcRenderer } from "electron";
import { type Bridge, CHANNEL, type Change } from "../shared/bridge";
import type { Repositories } from "../shared/github";

// THE BRIDGE, the window's side: the list of requests, and nothing else. The
// window gets plain functions; Electron's own objects never cross.

/** Hears what the engine tells on one channel; returns the way to stop. */
function hearing<T>(channel: string, listener: (told: T) => void): () => void {
  const hear = (_event: unknown, told: T) => listener(told);
  ipcRenderer.on(channel, hear);
  return () => {
    ipcRenderer.removeListener(channel, hear);
  };
}

const myux: Bridge = {
  home: {
    current: () => ipcRenderer.invoke(CHANNEL.homeCurrent),
    make: () => ipcRenderer.invoke(CHANNEL.homeMake),
    open: () => ipcRenderer.invoke(CHANNEL.homeOpen),
    disconnect: () => ipcRenderer.invoke(CHANNEL.homeDisconnect),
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
    look: (path) => ipcRenderer.invoke(CHANNEL.notesLook, path),
    save: (path, text, basedOn, why) =>
      ipcRenderer.invoke(CHANNEL.notesSave, path, text, basedOn, why),
    written: () => ipcRenderer.invoke(CHANNEL.notesWritten),
    accept: (paths) => ipcRenderer.invoke(CHANNEL.notesAccept, paths),
    all: () => ipcRenderer.invoke(CHANNEL.notesAll),
    measure: () => ipcRenderer.invoke(CHANNEL.notesMeasure),
    differs: (paths) => ipcRenderer.invoke(CHANNEL.notesDiffers, paths),
    search: (query) => ipcRenderer.invoke(CHANNEL.notesSearch, query),
    pointedFrom: (path) => ipcRenderer.invoke(CHANNEL.notesPointedFrom, path),
    makeFolder: (path) => ipcRenderer.invoke(CHANNEL.notesMakeFolder, path),
    move: (from, to) => ipcRenderer.invoke(CHANNEL.notesMove, from, to),
    trash: (path) => ipcRenderer.invoke(CHANNEL.notesTrash, path),
    foundation: () => ipcRenderer.invoke(CHANNEL.notesFoundation),
    makeFoundation: (why) => ipcRenderer.invoke(CHANNEL.notesMakeFoundation, why),
  },
  clipboard: {
    read: () => ipcRenderer.invoke(CHANNEL.clipboardRead),
  },
  own: {
    read: () => ipcRenderer.invoke(CHANNEL.ownRead),
    seen: (names) => ipcRenderer.invoke(CHANNEL.ownSeen, names),
    workshop: () => ipcRenderer.invoke(CHANNEL.ownWorkshop),
  },
  update: {
    here: () => ipcRenderer.invoke(CHANNEL.updateHere),
    look: () => ipcRenderer.invoke(CHANNEL.updateLook),
    now: () => ipcRenderer.invoke(CHANNEL.updateNow),
    page: () => ipcRenderer.invoke(CHANNEL.updatePage),
  },
  look: {
    choosePicture: () => ipcRenderer.invoke(CHANNEL.lookChoose),
    chooseProfile: () => ipcRenderer.invoke(CHANNEL.lookChooseProfile),
    profiles: () => ipcRenderer.invoke(CHANNEL.lookProfiles),
    picture: (path) => ipcRenderer.invoke(CHANNEL.lookPicture, path),
  },
  choices: {
    read: () => ipcRenderer.invoke(CHANNEL.choicesRead),
    switchPart: (id, on) => ipcRenderer.invoke(CHANNEL.choicesSwitch, id, on),
    addModule: (id, added) => ipcRenderer.invoke(CHANNEL.choicesAdd, id, added),
    setLook: (look) => ipcRenderer.invoke(CHANNEL.choicesLook, look),
    setProfile: (picture) => ipcRenderer.invoke(CHANNEL.choicesProfile, picture),
    setModel: (use, model) => ipcRenderer.invoke(CHANNEL.choicesModel, use, model),
    setColour: (path, given) => ipcRenderer.invoke(CHANNEL.choicesColour, path, given),
    setOrder: (folder, names) => ipcRenderer.invoke(CHANNEL.choicesOrder, folder, names),
    setDeck: (pieces) => ipcRenderer.invoke(CHANNEL.choicesDeck, pieces),
    follow: (from, to) => ipcRenderer.invoke(CHANNEL.choicesFollow, from, to),
    onChange: (listener) => hearing(CHANNEL.choicesChanged, () => listener()),
  },
  ai: {
    state: () => ipcRenderer.invoke(CHANNEL.aiState),
    addKey: (ai, key) => ipcRenderer.invoke(CHANNEL.aiAddKey, ai, key),
    removeKey: (ai) => ipcRenderer.invoke(CHANNEL.aiRemoveKey, ai),
    keysPage: (ai) => ipcRenderer.invoke(CHANNEL.aiKeysPage, ai),
    correct: (text) => ipcRenderer.invoke(CHANNEL.aiCorrect, text),
    describe: (repository, files) => ipcRenderer.invoke(CHANNEL.aiDescribe, repository, files),
    release: (repository) => ipcRenderer.invoke(CHANNEL.aiRelease, repository),
    opens: (sentence) => ipcRenderer.invoke(CHANNEL.aiOpens, sentence),
  },
  skills: {
    room: () => ipcRenderer.invoke(CHANNEL.skillsRoom),
    makeRoom: () => ipcRenderer.invoke(CHANNEL.skillsMakeRoom),
    look: (anew) => ipcRenderer.invoke(CHANNEL.skillsLook, anew),
    mark: () => ipcRenderer.invoke(CHANNEL.skillsMark),
    read: (from, file) => ipcRenderer.invoke(CHANNEL.skillsRead, from, file),
    can: (connector) => ipcRenderer.invoke(CHANNEL.skillsCan, connector),
    make: (name, line) => ipcRenderer.invoke(CHANNEL.skillsMake, name, line),
    switch: (folder, ai, on) => ipcRenderer.invoke(CHANNEL.skillsSwitch, folder, ai, on),
    plugin: (id, on) => ipcRenderer.invoke(CHANNEL.skillsPlugin, id, on),
    account: () => ipcRenderer.invoke(CHANNEL.skillsAccount),
    find: (words) => ipcRenderer.invoke(CHANNEL.skillsFind, words),
    lookAt: (wanted) => ipcRenderer.invoke(CHANNEL.skillsLookAt, wanted),
    take: (parts) => ipcRenderer.invoke(CHANNEL.skillsTake, parts),
    box: (box, ai, on) => ipcRenderer.invoke(CHANNEL.skillsBox, box, ai, on),
    part: (box, part, on) => ipcRenderer.invoke(CHANNEL.skillsPart, box, part, on),
    throwOut: (box) => ipcRenderer.invoke(CHANNEL.skillsThrowOut, box),
    news: (anew) => ipcRenderer.invoke(CHANNEL.skillsNews, anew),
    both: (file) => ipcRenderer.invoke(CHANNEL.skillsBoth, file),
    stay: (box) => ipcRenderer.invoke(CHANNEL.skillsStay, box),
    waits: () => ipcRenderer.invoke(CHANNEL.skillsWaits),
    bring: (ai, folder) => ipcRenderer.invoke(CHANNEL.skillsBring, ai, folder),
    own: (box, part) => ipcRenderer.invoke(CHANNEL.skillsOwn, box, part),
    onGitHub: (box) => ipcRenderer.invoke(CHANNEL.skillsOnGitHub, box),
  },
  github: {
    room: () => ipcRenderer.invoke(CHANNEL.githubRoom),
    makeRoom: () => ipcRenderer.invoke(CHANNEL.githubMakeRoom),
    all: () => ipcRenderer.invoke(CHANNEL.githubAll),
    fetch: (link) => ipcRenderer.invoke(CHANNEL.githubFetch, link),
    follow: (link) => ipcRenderer.invoke(CHANNEL.githubFollow, link),
    offers: () => ipcRenderer.invoke(CHANNEL.githubOffers),
    news: () => ipcRenderer.invoke(CHANNEL.githubNews),
    stop: () => ipcRenderer.invoke(CHANNEL.githubStop),
    forget: (name) => ipcRenderer.invoke(CHANNEL.githubForget, name),
    stand: (name) => ipcRenderer.invoke(CHANNEL.githubStand, name),
    ask: (name) => ipcRenderer.invoke(CHANNEL.githubAsk, name),
    inside: (name) => ipcRenderer.invoke(CHANNEL.githubInside, name),
    newest: (name) => ipcRenderer.invoke(CHANNEL.githubNewest, name),
    changes: (name) => ipcRenderer.invoke(CHANNEL.githubChanges, name),
    commit: (name, files, words, seen) =>
      ipcRenderer.invoke(CHANNEL.githubCommit, name, files, words, seen),
    lines: (name, file, commit) => ipcRenderer.invoke(CHANNEL.githubLines, name, file, commit),
    undo: (name, file) => ipcRenderer.invoke(CHANNEL.githubUndo, name, file),
    takeBack: (name, id) => ipcRenderer.invoke(CHANNEL.githubTakeBack, name, id),
    history: (name, from, after) => ipcRenderer.invoke(CHANNEL.githubHistory, name, from, after),
    inCommit: (name, id) => ipcRenderer.invoke(CHANNEL.githubInCommit, name, id),
    outgoing: (name) => ipcRenderer.invoke(CHANNEL.githubOutgoing, name),
    push: (name, shown, seen) => ipcRenderer.invoke(CHANNEL.githubPush, name, shown, seen),
    showFolder: (name) => ipcRenderer.invoke(CHANNEL.githubShowFolder, name),
    about: (name, again) => ipcRenderer.invoke(CHANNEL.githubAbout, name, again),
    showPage: (name, of) => ipcRenderer.invoke(CHANNEL.githubShowPage, name, of),
    who: () => ipcRenderer.invoke(CHANNEL.githubWho),
    signIn: () => ipcRenderer.invoke(CHANNEL.githubSignIn),
    signInPage: () => ipcRenderer.invoke(CHANNEL.githubSignInPage),
    signedIn: () => ipcRenderer.invoke(CHANNEL.githubSignedIn),
    stopSignIn: () => ipcRenderer.invoke(CHANNEL.githubStopSignIn),
    checks: (name) => ipcRenderer.invoke(CHANNEL.githubChecks, name),
    whyFailed: (name, check) => ipcRenderer.invoke(CHANNEL.githubWhyFailed, name, check),
    runAgain: (name, check) => ipcRenderer.invoke(CHANNEL.githubRunAgain, name, check),
    showCheck: (name, check) => ipcRenderer.invoke(CHANNEL.githubShowCheck, name, check),
    proposals: (name) => ipcRenderer.invoke(CHANNEL.githubProposals, name),
    proposedLines: (name, number, file) =>
      ipcRenderer.invoke(CHANNEL.githubProposedLines, name, number, file),
    takeIn: (name, number, upTo) => ipcRenderer.invoke(CHANNEL.githubTakeIn, name, number, upTo),
    turnDown: (name, number, back) =>
      ipcRenderer.invoke(CHANNEL.githubTurnDown, name, number, back),
    showProposal: (name, number) => ipcRenderer.invoke(CHANNEL.githubShowProposal, name, number),
    fromOriginal: (name) => ipcRenderer.invoke(CHANNEL.githubFromOriginal, name),
    releases: (name) => ipcRenderer.invoke(CHANNEL.githubReleases, name),
    publish: (name, wanted) => ipcRenderer.invoke(CHANNEL.githubPublish, name, wanted),
    showRelease: (name, id) => ipcRenderer.invoke(CHANNEL.githubShowRelease, name, id),
    year: () => ipcRenderer.invoke(CHANNEL.githubYear),
    takeOut: (name) => ipcRenderer.invoke(CHANNEL.githubTakeOut, name),
    signOut: () => ipcRenderer.invoke(CHANNEL.githubSignOut),
    nameMe: () => ipcRenderer.invoke(CHANNEL.githubNameMe),
    loose: () => ipcRenderer.invoke(CHANNEL.githubLoose),
    create: (wanted) => ipcRenderer.invoke(CHANNEL.githubCreate, wanted),
    gitPage: () => ipcRenderer.invoke(CHANNEL.githubGitPage),
    ghPage: () => ipcRenderer.invoke(CHANNEL.githubGhPage),
    onChange: (listener) => hearing<Repositories>(CHANNEL.githubChanged, listener),
  },
  onChange: (listener) => hearing<Change>(CHANNEL.changed, listener),
};

contextBridge.exposeInMainWorld("myux", myux);
