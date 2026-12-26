/* What every part of the machine can ask of it. */
import { createContext, useContext } from "react";

import type { PadThere } from "../../parts/pad/pad.js";
import type { By, Light } from "./light.js";
import type { Game } from "./games.js";
import type { RoomId } from "./things.js";

export type Place = "shelf" | "friends" | "trophies" | "shop" | "gallery" | "downloads";
export const PLACES: Place[] = ["shelf", "friends", "trophies", "shop", "gallery", "downloads"];

export type Console = {
  /** Every controller there is. */
  pads: readonly PadThere[];
  place: Place;
  visit: (place: Place) => void;
  /** Somebody is about to: the rooms are fetched, so that by the press there's no empty one to stand in. */
  reach: () => void;
  /** Takes a cartridge into the hand, from wherever they are. */
  take: (game: Game) => void;
  /** Puts it in the slot, and opens it. */
  play: (game: Game) => void;
  /** One of the machine's own games, straight from anywhere. */
  open: (game: Game) => void;
  /** Hangs another wall for a while, to see what it's like. */
  tryRoom: (room: RoomId | null) => void;
  trying: RoomId | null;
  openSettings: () => void;
  sleep: () => void;
  switchPlayer: () => void;
  /** Starts from the first evening: everything it remembers is gone. */
  forget: () => void;
  light: () => Light | null;
  by: By;
};
export const Consola = createContext<Console | null>(null);
export const useConsole = () => useContext(Consola)!;
