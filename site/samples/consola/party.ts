/* Who has been asked along, who came, and since when they've been talking. It ends when the machine is left. */
import { useSyncExternalStore } from "react";

import { notify, win } from "./memory.js";
import { friends } from "./people.js";
import { after } from "./time.js";

export type Party = { /** Who's in it, besides whoever is here. */ among: readonly string[]; /** Asked, and hasn't said yet. */ asked: readonly string[]; /** When the first one came, on the page's clock. */ since: number; muted: boolean; /** What they said when they were asked. */ answers: Readonly<Record<string, string>> };
const none: Party = { among: [], asked: [], since: 0, muted: false, answers: {} };
let party = none;
const listeners = new Set<() => void>();
const set = (next: Partial<Party>) => {
  party = { ...party, ...next };
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useParty = () => useSyncExternalStore(subscribe, () => party, () => none);
export const getParty = () => party;

export function ask(id: string) {
  const friend = friends.find((each) => each.id === id);
  if (!friend || party.among.includes(id) || party.asked.includes(id)) return;
  const { [id]: _, ...answers } = party.answers;
  set({ asked: [...party.asked, id], answers });
  after(friend.after, () => {
    // Thought better of it in the meantime.
    if (!party.asked.includes(id)) return;
    const among = friend.joins ? [...party.among, id] : party.among;
    set({ asked: party.asked.filter((each) => each !== id), among, since: party.among.length ? party.since : performance.now(), answers: { ...party.answers, [id]: friend.answer } });
    notify({ kind: "friend", title: friend.joins ? `${friend.name.split(" ")[0]} is in` : friend.name.split(" ")[0], text: friend.answer, friend: id });
    if (among.length >= 2) win("company");
  });
}
export const takeBack = (id: string) => set({ asked: party.asked.filter((each) => each !== id) });
export const showOut = (id: string) => set({ among: party.among.filter((each) => each !== id) });
export const mute = (muted: boolean) => set({ muted });
export const leaveParty = () => set(none);
