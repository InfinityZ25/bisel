/*
 * Where somebody is, as an address: "#map/lisk", "#window/lisk+dow", or with an
 * hour that then stands still: "#window/ammerby@2027-05-14T06:10".
 */
import { readTime } from "../model/heavens.js";
import { townOf, type Town } from "../model/island.js";

export type Room = "window" | "map" | "towns";
export type Address = { room: Room; town: Town | null; other: Town | null; at: number | null };
/** Hours worth a name of their own. */
const named: Record<string, string> = {
  dawn: "window/ammerby@2027-06-18T04:50",
  night: "window/ammerby@2027-04-21T22:00",
  dusk: "window/dow@2027-04-30T18:25",
};
const bare = (hash: string) => hash.replace(/^#/, "");
/** Whether it's an address of ours at all. The page's own link to its content isn't, and mustn't move anyone. */
export const isAddress = (hash: string) => bare(hash) === "" || Object.hasOwn(named, bare(hash)) || /^(window|map|towns)(?![a-z-])/.test(bare(hash));
export function readAddress(hash: string): Address {
  const text = bare(hash);
  const [, room, town, other, time] = /^(window|map|towns)?(?:\/([a-z]+))?(?:\+([a-z]+))?(?:@(.+))?$/.exec(Object.hasOwn(named, text) ? named[text] : text) ?? [];
  const [one, two] = [townOf(town ?? null) ?? null, townOf(other ?? null) ?? null];
  return { room: (room as Room | undefined) ?? "window", town: one, other: two === one ? null : two, at: time ? readTime(time) : null };
}
const written = (at: number) => new Date(Date.UTC(2000, 0, 1) + at * 3.6e6).toISOString().slice(0, 16);
export const writeAddress = ({ room, town, other, at }: Address) => `#${room}${town ? `/${town.id}` : ""}${other ? `+${other.id}` : ""}${at === null ? "" : `@${written(at)}`}`;
