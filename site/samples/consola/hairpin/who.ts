/* Everybody who may be on the road, how well they drive, and how their times are said. */
import { friends, players } from "../people.js";
import type { Driver } from "./play.js";
import type { RideId } from "./rides.js";

/** Each has a car in the colour of their face. */
export const people = [...players, ...friends].map(({ id, name, face }) => ({ id: id as string, name: name.split(" ")[0], face }));
export const hues = people.map(({ face }) => face.hue);
/** Who there is to beat, the quickest first, and what each of them likes best. If one of them is who's playing, the last of them comes along. */
const field: { id: string; ride: RideId; skill: number; off: number; bold: number }[] = [{ id: "nan", ride: "racer", skill: 0.865, off: 0, bold: 0.5 }, { id: "olu", ride: "bike", skill: 0.82, off: 0.5, bold: 0.6 }, { id: "ines", ride: "truck", skill: 0.775, off: -0.5, bold: 0.35 }, { id: "bea", ride: "coupe", skill: 0.82, off: 0.3, bold: 0.4 }];
export const coatOf = (id: string) => people.findIndex((each) => each.id === id);
export const carOf = (id: string, ride: RideId = "racer"): Driver => {
  const coat = coatOf(id);
  return { id, name: people[coat].name, coat, ride };
};
/** So many of the others as there are cars left, and in front of whoever is playing. */
export const rivals = (playing: readonly string[]): Driver[] => field.filter(({ id }) => !playing.includes(id)).slice(0, 4 - playing.length).map(({ id, ride, ...hand }) => ({ ...carOf(id, ride), hand }));

export const places = ["1st", "2nd", "3rd", "4th"];
/** A lap, to the hundredth. */
export const lapse = (seconds: number) => `${seconds >= 60 ? `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, "0")}` : seconds.toFixed(2)}`;
/** What a watch says while it's running. */
export const running = (seconds: number) => {
  const tenths = Math.max(0, Math.floor(seconds * 10));
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
};
