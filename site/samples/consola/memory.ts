/* The machine's memory, for whoever wants to read it or has something to tell it. */
import { useSyncExternalStore } from "react";

import { games } from "./games.js";
import { playerOf, type PlayerId } from "./people.js";
import { begin, change, recall, type Happening, type Save } from "./save.js";
import { trophies } from "./things.js";

const KEY = "bisel-consola";
const first = begin();
let save = first;
let read = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function getSave(): Save {
  if (!read && typeof window !== "undefined") {
    read = true;
    try {
      save = recall(localStorage.getItem(KEY));
    } catch {
      // Nowhere to keep it. It's remembered for as long as the page is.
    }
  }
  return save;
}
export const useSave = () => useSyncExternalStore(subscribe, getSave, () => first);

/** What there is to say, on the Island: the last few things that happened, oldest first. */
export type Notice = { id: number; kind: "trophy" | "download" | "friend" | "pad" | "plain"; title: string; text: string; trophy?: string; friend?: string };
let notices: Notice[] = [];
let count = 0;
export const useNotices = () => useSyncExternalStore(subscribe, () => notices, () => none);
const none: Notice[] = [];
const say = () => listeners.forEach((listener) => listener());
export function notify(notice: Omit<Notice, "id">) {
  notices = [...notices, { ...notice, id: ++count }].slice(-5);
  say();
}
export function heard(id: number) {
  notices = notices.filter((notice) => notice.id !== id);
  say();
}

export function tell(happened: Happening) {
  const before = getSave();
  save = change(before, happened);
  if (save === before) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Full, or forbidden. The same.
  }
  say();
  if ((happened.type === "insert" || happened.type === "played") && save.who && games.every(({ slug }) => save.players[save.who!].played[slug])) win("shelf");
  // What has come down is said once, whoever it was that told the clock.
  if (happened.type === "fetch") for (const job of before.jobs) if (!save.jobs.some(({ id }) => id === job.id)) notify({ kind: "download", title: job.name, text: job.id === "update" ? "Installed. Nothing looks different" : "It’s here. Find it in the settings" });
}

/** Earned, if it wasn't already, and if anybody is sitting there to have earned it. Or by somebody who sits beside them. */
export function win(id: string, by?: PlayerId) {
  const { who: own, players } = getSave();
  const who = by ?? own;
  const trophy = trophies.find((each) => each.id === id);
  if (!who || !trophy || players[who].won[id]) return;
  tell({ type: "win", trophy: id, now: Date.now(), who });
  // Several who earn it together hear it once.
  if (!notices.some((each) => each.trophy === id)) notify({ kind: "trophy", title: trophy.name, text: who === own ? trophy.how : `${playerOf(who).name} has it. ${trophy.how}`, trophy: id });
}
