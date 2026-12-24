/* What it remembers between visits. Whatever's in the drawer that isn't ours, or isn't whole, is left out and the rest is kept. */
import { useSyncExternalStore } from "react";

import { errands } from "../model/ahead.js";
import { townOf } from "../model/island.js";
import { windUnits, type Units } from "../model/say.js";

const DRAWER = "bisel-cumulus";
export type Memory = Units & {
  town: string;
  /** The town it's compared with, or none. */
  other: string | null;
  /** When each town's rain gauge was last emptied. */
  emptied: Record<string, number>;
  /** Where the barometer's own hand was left, and when. */
  hands: Record<string, { at: number; pressure: number }>;
  /** Warnings that have been read. */
  read: string[];
  errand: string | null;
  /** Closed by hand. */
  shutters: boolean;
  /** Pulled on though it was light, or put out though it was dark. Otherwise it knows when. */
  lamp: "on" | "out" | null;
  /** They've been here before. */
  met: boolean;
};
const blank: Memory = { town: "ammerby", other: null, temp: "c", wind: "kmh", emptied: {}, hands: {}, read: [], errand: null, shutters: false, lamp: null, met: false };

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const record = (value: unknown): [string, unknown][] => (value && typeof value === "object" && !Array.isArray(value) ? Object.entries(value) : []);
/** Makes sense of whatever was in there. */
export function understood(kept: unknown): Memory {
  const from = Object.fromEntries(record(kept)) as Partial<Record<keyof Memory | "version", unknown>>;
  if (from.version !== 1) return { ...blank };
  const other = townOf(String(from.other))?.id ?? null;
  const town = townOf(String(from.town))?.id ?? blank.town;
  return {
    town, other: other === town ? null : other,
    temp: from.temp === "f" ? "f" : "c",
    wind: typeof from.wind === "string" && Object.hasOwn(windUnits, from.wind) ? (from.wind as Units["wind"]) : "kmh",
    emptied: Object.fromEntries(record(from.emptied).filter((each): each is [string, number] => isNumber(each[1]))),
    hands: Object.fromEntries(record(from.hands).filter((each): each is [string, { at: number; pressure: number }] => {
      const hand = Object.fromEntries(record(each[1]));
      return isNumber(hand.at) && isNumber(hand.pressure);
    })),
    read: Array.isArray(from.read) ? from.read.filter((each): each is string => typeof each === "string").slice(-40) : [],
    errand: errands.find(({ id }) => id === from.errand)?.id ?? null,
    shutters: from.shutters === true,
    lamp: from.lamp === "on" || from.lamp === "out" ? from.lamp : null,
    met: from.met === true,
  };
}

let memory: Memory = blank;
const listeners = new Set<() => void>();
export const recall = () => memory;
export function readMemory(): Memory {
  try {
    memory = understood(JSON.parse(localStorage.getItem(DRAWER) ?? "null"));
  } catch {
    memory = { ...blank };
  }
  listeners.forEach((listen) => listen());
  return memory;
}
export function remember(part: Partial<Memory>) {
  memory = { ...memory, ...part };
  try {
    localStorage.setItem(DRAWER, JSON.stringify({ version: 1, ...memory }));
  } catch {
    // Private, or full: it's kept for as long as the page is open.
  }
  listeners.forEach((listen) => listen());
}
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useMemory = () => useSyncExternalStore(listen, () => memory, () => blank);
/** As on the first day. */
export const forget = () => remember({ ...blank, met: true });
