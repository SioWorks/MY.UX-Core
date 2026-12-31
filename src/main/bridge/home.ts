import { CHANNEL, type HomeResult } from "../../shared/bridge";
import {
  addModule,
  currentHome,
  disconnectHome,
  followGiven,
  makeHome,
  openHome,
  readChoices,
  setColour,
  setDeck,
  setLook,
  setModel,
  setOrder,
  setProfile,
  switchPart,
} from "../home/home";
import { choosePicture, chooseProfile, pictureData, profilesIn } from "../home/look";
import { answer, answerIn, aside, isText, withHome } from "./answers";

// THE HOME, asked for: which one it is, a new one made, another opened, disconnected; the person's
// choices that lie in it, in my.ux.json; and the pictures in its look/.

export function answerHome({
  shown,
  changed,
  leaving,
}: {
  /** The window's page is there: the first thing it asks for is its home. */
  shown: () => void;
  /** Another home is open now, or none. */
  changed: () => Promise<void>;
  /** This one is left: what is on its way into it ends first. */
  leaving: () => Promise<unknown>;
}): void {
  async function afterHome(result: HomeResult): Promise<HomeResult> {
    if (result.ok) await changed().catch(aside);
    return result;
  }

  answer(CHANNEL.homeCurrent, () => {
    // the first thing a page asks for: it is there, and it works
    shown();
    return currentHome();
  });
  answerIn(CHANNEL.homeMake, async (win) => afterHome(await makeHome(win)));
  answerIn(CHANNEL.homeOpen, async (win) => afterHome(await openHome(win)));
  answer(CHANNEL.homeDisconnect, async () => {
    // as when MY.UX is closed: what is on its way into this home ends first
    await leaving();
    const now = await disconnectHome();
    await changed().catch(aside);
    return now;
  });

  answer(CHANNEL.choicesRead, () => withHome((home) => readChoices(home)));
  answer(CHANNEL.choicesSwitch, (id, on) => {
    if (!isText(id) || typeof on !== "boolean") return { ok: false, reason: "name" };
    return withHome((home) => switchPart(home, id, on));
  });
  answer(CHANNEL.choicesAdd, (id, added) => {
    if (!isText(id) || typeof added !== "boolean") return { ok: false, reason: "name" };
    return withHome((home) => addModule(home, id, added));
  });
  answer(CHANNEL.choicesLook, (look) => withHome((home) => setLook(home, look)));
  answer(CHANNEL.choicesProfile, (picture) => withHome((home) => setProfile(home, picture)));
  answer(CHANNEL.choicesModel, (use, model) => withHome((home) => setModel(home, use, model)));
  answer(CHANNEL.choicesColour, (at, given) => {
    if (!isText(at)) return { ok: false, reason: "outside" };
    return withHome((home) => setColour(home, at, given));
  });
  answer(CHANNEL.choicesOrder, (folder, names) => {
    if (!isText(folder)) return { ok: false, reason: "outside" };
    return withHome((home) => setOrder(home, folder, names));
  });
  answer(CHANNEL.choicesDeck, (pieces) => withHome((home) => setDeck(home, pieces)));
  answer(CHANNEL.choicesFollow, (from, to) => {
    if (!isText(from) || !isText(to)) return { ok: false, reason: "outside" };
    return withHome((home) => followGiven(home, from, to));
  });

  answerIn(CHANNEL.lookChoose, (win) => withHome((home) => choosePicture(home, win)));
  answerIn(CHANNEL.lookChooseProfile, (win) => withHome((home) => chooseProfile(home, win)));
  answer(CHANNEL.lookProfiles, () => withHome(profilesIn));
  answer(CHANNEL.lookPicture, (relative) => {
    if (!isText(relative)) return { ok: false, reason: "outside" };
    return withHome((home) => pictureData(home, relative));
  });
}
