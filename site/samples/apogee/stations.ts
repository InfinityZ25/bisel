import { CHARGE, COLD, PRESSURE, full, gauges, loaded, type Ground } from "./ground.js";
import type { Rocket } from "./rockets.js";

export type StationId = "weather" | "range" | "tanks" | "engines" | "power" | "guidance";
/** What can be asked of a station. */
export type Remedy = "horn" | "vent" | "bleed" | "swap" | "out-0" | "out-1" | "out-2" | "in";
export type Station = {
  id: StationId;
  /** Not yet, ready, or no. */
  says: "busy" | "go" | "no";
  why: string;
  /** What to do about it, if there's anything but wait. */
  remedies?: { id: Remedy; label: string }[];
};

/** In the order they're asked. */
export const stations: { id: StationId; name: string; watches: string }[] = [
  { id: "weather", name: "Weather", watches: "The wind ten kilometres up" },
  { id: "range", name: "Range", watches: "The sea under the way up" },
  { id: "tanks", name: "Tanks", watches: "What’s in them, and how hard it pushes" },
  { id: "engines", name: "Engines", watches: "How cold they are" },
  { id: "power", name: "Power", watches: "The battery" },
  { id: "guidance", name: "Guidance", watches: "Whether its three gauges agree" },
];
export const nameOf = (id: StationId) => stations.find((station) => station.id === id)!.name;

const bar = (value: number) => value.toFixed(1);
const letters = ["A", "B", "C"];

/** What each would answer if it were asked now. */
export function answers(ground: Ground, rocket: Rocket): Station[] {
  const { wind, boat, horn, pressure, pressing, vent, cycling, engine, bleed, battery, internal, leaking, swapping, odd, out } = ground;
  const weather = (): Omit<Station, "id"> => {
    const much = `${Math.round(wind)} m/s aloft. ${rocket.name} stands ${rocket.limits.wind}.`;
    return wind > rocket.limits.wind ? { says: "no", why: `${much} It blows over in a minute or two.` } : { says: "go", why: much };
  };
  const range = (): Omit<Station, "id"> => {
    if (boat === null) return { says: "go", why: "Nobody about." };
    if (horn) return { says: "no", why: `They’ve heard us. Clear in ${Math.ceil(boat / 5)} seconds.` };
    return { says: "no", why: "A fishing boat where the first stage comes down. In no hurry.", remedies: [{ id: "horn", label: "Sound the horn" }] };
  };
  const tanks = (): Omit<Station, "id"> => {
    if (cycling > 0) return { says: "no", why: "Opening and shutting the vent." };
    if (vent === "stuck") return { says: "no", why: `The vent’s stuck. ${bar(pressure)} bar and rising; they burst at ${bar(PRESSURE.bursts)}.`, remedies: [{ id: "vent", label: "Cycle the vent" }] };
    if (!full(ground)) return { says: "busy", why: `Loading, ${Math.round(loaded(ground) * 100)} % in.` };
    if (!pressing) return { says: "busy", why: "Full. Waiting for the pressure switch." };
    if (pressure < PRESSURE.flying - 0.25) return { says: "busy", why: `${bar(pressure)} bar, on the way to ${bar(PRESSURE.flying)}.` };
    return { says: "go", why: `Full, at ${bar(pressure)} bar.` };
  };
  const engines = (): Omit<Station, "id"> => {
    if (engine <= COLD) return { says: "go", why: `${Math.round(engine)} K. Cold enough.` };
    if (engine > 286) return { says: "busy", why: "Warm. They’re cooled when there’s oxygen to do it with." };
    return ground.slow && !bleed ? { says: "no", why: `${Math.round(engine)} K and hardly falling. They want ${COLD}.`, remedies: [{ id: "bleed", label: "Open the bleed" }] } : { says: "busy", why: `${Math.round(engine)} K, on the way to ${COLD}.` };
  };
  const power = (): Omit<Station, "id"> => {
    const charge = `${Math.round(battery)} %`;
    if (swapping > 0) return { says: "no", why: `Changing the battery. ${Math.ceil(swapping)} seconds.` };
    if (leaking) return { says: "no", why: `${charge}, and running out of somewhere.`, remedies: [{ id: "swap", label: "New battery" }] };
    if (battery < CHARGE) return { says: "no", why: internal ? `${charge}. Give it the cable back for a while.` : `${charge} and charging. It takes ${CHARGE} to get there.` };
    return internal ? { says: "go", why: `On its own, at ${charge}.` } : { says: "busy", why: `On the cable, at ${charge}. Waiting for the switch.` };
  };
  const guidance = (): Omit<Station, "id"> => {
    const all = gauges(ground);
    if (!odd && out === null) return { says: "go", why: "All three gauges agree." };
    const heard = all.map((value, index) => `${letters[index]} ${bar(value)}`).filter((_, index) => index !== out);
    const back = { id: "in" as const, label: `Listen to ${letters[out ?? 0]}` };
    if (out === null) return { says: "no", why: `The gauges disagree: ${heard.join(", ")}. Which one’s wrong?`, remedies: letters.map((letter, index) => ({ id: `out-${index}` as Remedy, label: `Leave out ${letter}` })) };
    return odd && out !== odd.which ? { says: "no", why: `${heard.join(" and ")} still disagree.`, remedies: [back] } : { says: "go", why: `Going by two: ${heard.join(" and ")}.` };
  };
  const all = { weather, range, tanks, engines, power, guidance };
  return stations.map(({ id }) => ({ id, ...all[id]() }));
}

/** Does what was asked. Says whether there was anything to do. */
export function mend(remedy: Remedy, ground: Ground): boolean {
  if (remedy === "horn") return ground.boat !== null && !ground.horn && (ground.horn = true);
  if (remedy === "vent") {
    if (ground.vent !== "stuck" || ground.cycling > 0) return false;
    ground.cycling = 6;
    ground.cycles += 1;
    return true;
  }
  if (remedy === "bleed") return !ground.bleed && (ground.bleed = true);
  if (remedy === "swap") {
    if (!ground.leaking || ground.swapping > 0) return false;
    Object.assign(ground, { swapping: 24, internal: false });
    return true;
  }
  if (remedy === "in") ground.out = null;
  else ground.out = Number(remedy.slice(4)) as 0 | 1 | 2;
  return true;
}
