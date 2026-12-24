/* Everything the machine remembers, and every way it changes. */
import { desk, MASTER, patterns, type Channel, type Pattern, type Slot, type Step } from "./data.js";

export type Machine = {
  patterns: Pattern[];
  /** The one on the keys, which is also the one being heard. */
  slot: Slot;
  /** Pressed while another was playing: it comes in at the next bar. */
  waiting: Slot | null;
  playing: boolean;
  channels: Channel[];
  master: number;
  /** The track whose sound is on the dials. */
  selected: number;
  /** What each pattern's steps were before, and what undoing took away. */
  past: Record<Slot, Step[][][]>;
  future: Record<Slot, Step[][][]>;
};

export type Change =
  | { type: "step"; track: number; step: number; value: Step; /** The first of a stroke: what undoing goes back to. */ fresh: boolean }
  | { type: "steps"; slot: Slot; tracks: Step[][] }
  | { type: "undo" | "redo" }
  | { type: "pattern"; to: Partial<Pick<Pattern, "tempo" | "swing">> }
  | { type: "channel"; track: number; to: Partial<Channel> }
  | { type: "master"; to: number }
  | { type: "select"; track: number }
  | { type: "wait"; slot: Slot | null }
  | { type: "show"; slot: Slot }
  | { type: "play"; on: boolean };

const none = (): Record<Slot, Step[][][]> => ({ a: [], b: [], c: [], d: [] });
export const start: Machine = { patterns, slot: "a", waiting: null, playing: false, channels: desk, master: MASTER, selected: 0, past: none(), future: none() };

export const shown = (machine: Machine) => machine.patterns.find((each) => each.slot === machine.slot)!;
const REMEMBERED = 60;

export function change(now: Machine, by: Change): Machine {
  const pattern = (slot: Slot, to: Partial<Pattern>) => now.patterns.map((each) => (each.slot === slot ? { ...each, ...to } : each));
  /** Goes one way along what happened, leaving what was here behind on the other. */
  const travel = (from: "past" | "future", onto: "past" | "future"): Machine => {
    const tracks = now[from][now.slot].at(-1);
    if (!tracks) return now;
    return {
      ...now,
      patterns: pattern(now.slot, { tracks }),
      [from]: { ...now[from], [now.slot]: now[from][now.slot].slice(0, -1) },
      [onto]: { ...now[onto], [now.slot]: [...now[onto][now.slot], shown(now).tracks] },
    };
  };
  const remember = (slot: Slot) => ({
    past: { ...now.past, [slot]: [...now.past[slot].slice(-REMEMBERED), now.patterns.find((each) => each.slot === slot)!.tracks] },
    future: { ...now.future, [slot]: [] },
  });
  switch (by.type) {
    case "step": {
      const { tracks } = shown(now);
      if (tracks[by.track][by.step] === by.value) return now;
      return { ...now, ...(by.fresh ? remember(now.slot) : undefined), patterns: pattern(now.slot, { tracks: tracks.with(by.track, tracks[by.track].with(by.step, by.value)) }) };
    }
    case "steps":
      return { ...now, ...remember(by.slot), patterns: pattern(by.slot, { tracks: by.tracks }) };
    case "undo":
      return travel("past", "future");
    case "redo":
      return travel("future", "past");
    case "pattern":
      return { ...now, patterns: pattern(now.slot, by.to) };
    case "channel":
      return { ...now, channels: now.channels.with(by.track, { ...now.channels[by.track], ...by.to }) };
    case "master":
      return { ...now, master: by.to };
    case "select":
      return now.selected === by.track ? now : { ...now, selected: by.track };
    case "wait":
      return { ...now, waiting: by.slot };
    case "show":
      return { ...now, slot: by.slot, waiting: null };
    case "play":
      // Stopped while one was waiting: there's no next bar for it to wait for.
      return { ...now, playing: by.on, slot: now.waiting ?? now.slot, waiting: null };
  }
}
