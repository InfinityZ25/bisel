import { createAir } from "./air.js";
import { chance } from "./chance.js";
import { clock, howHigh } from "./clock.js";
import { createCount } from "./count.js";
import { EACH, LEAST, WINDOW, inTheAir, type Day, type Entry, type Order, type Say } from "./day.js";
import { newBody, type Flow } from "./flight.js";
import { LAST_STOP, PRESSURE, RECYCLED, START, newGround } from "./ground.js";
import type { Rocket } from "./rockets.js";
import { answers, mend, nameOf, stations, type Station } from "./stations.js";

const still: Flow = { thrust: 0, load: 0, strain: 0, felt: 1, speed: 0, mach: 0, mass: 0 };
/** What isn't written down: it's for hearing, or for seeing at the moment. */
const passing = ["second", "call"];
/** An order, and on which beat of the day it was given. */
export type Given = [beat: number, order: Order];
/** Seconds of the day in a beat, and in one while it's asleep half way round the world. */
const [BEAT, LONG] = [0.05, 0.25];

export type Mission = ReturnType<typeof createMission>;

/**
 * A day at the pad and what comes after. It goes by in beats that are always as
 * long, however often anyone looks: so the same seed and the same orders on the
 * same beats are the same day, and one that was left can be had back.
 */
export function createMission(rocket: Rocket, { seed, cargo = rocket.cargo[1], gentle = false }: { seed: number; cargo?: number; /** For someone's first: one small thing goes wrong, and nothing in the air. */ gentle?: boolean }) {
  const luck = chance(seed);
  const day: Day = {
    rocket, cargo, phase: "ready", time: -START, ahead: 0, held: null, window: WINDOW,
    ground: newGround(rocket, luck), poll: null, overruled: [],
    body: newBody([1, 1]), flow: still, throttle: { asked: 1, now: 0, told: 1, since: 0 },
    most: { load: 0, strain: 0, felt: 0, at: 0 },
    since: { ignition: null, parted: null, lit: null, lost: null, cut: null, coasted: 0 },
    stuck: false, past: false, cause: null, holds: 0, log: [], trace: [],
  };
  const heard = new Set<(entry: Entry) => void>();
  let entries = 0;
  const say: Say = (what, text, tone = "plain", station) => {
    const entry: Entry = { id: ++entries, at: clock(day.time), text, tone, what, station };
    if (!passing.includes(what)) day.log = [...day.log.slice(-79), entry];
    heard.forEach((listener) => listener(entry));
  };
  const lose: Parameters<typeof createCount>[2]["lose"] = (cause, text) => {
    Object.assign(day, { phase: "lost", cause });
    day.since.lost = 0;
    day.throttle.now = 0;
    day.flow = { ...day.flow, thrust: 0 };
    say("lost", text, "bad");
  };
  const count = createCount(day, luck, { say, lose, gentle });
  const air = createAir(day, luck, chance(seed ^ 0x5eed), { say, lose, gentle });

  let beats = 0;
  const given: Given[] = [];
  const asleep = () => day.phase === "coast" || day.phase === "orbit";
  const beat = () => {
    beats += 1;
    const seconds = asleep() ? LONG : BEAT;
    if (day.phase === "count" || day.phase === "final") count.step(seconds);
    else if (inTheAir(day)) air.step(seconds);
    else if (day.phase === "orbit") {
      day.time += seconds;
      day.since.cut! += seconds;
      air.drift(seconds);
    } else if (day.since.lost !== null) day.since.lost += seconds;
  };

  const obey = (order: Order): boolean => {
    const { ground, throttle } = day;
    const counting = day.phase === "count";
    switch (order.do) {
      case "start":
        if (day.phase !== "ready") return false;
        day.phase = "count";
        say("start", `The count’s running. ${rocket.name} is taking on propellant.`);
        return true;
      case "hold":
        if (day.phase === "final") {
          if (day.since.ignition !== null) count.shutDown("You called a hold. Engines off.");
          else {
            day.holds += 1;
            count.sendBack(RECYCLED, `Held. Back to ${clock(-RECYCLED)}.`, "warn");
          }
          return true;
        }
        if (!counting || (day.held && !day.held.own)) return false;
        day.held = null;
        count.hold("Your call.", false);
        return true;
      case "resume": {
        if (!counting || !day.held) return false;
        const lacking = count.lacks(-day.time);
        if (lacking) day.held = { ...day.held, why: lacking, own: true };
        else if (day.time >= -LAST_STOP - 0.01) return false;
        else count.go();
        return true;
      }
      case "recycle":
        if (!counting || !day.held || day.time < -RECYCLED * 2) return false;
        count.sendBack(RECYCLED * 2, `Back to ${clock(-RECYCLED * 2)}.`, "plain");
        return true;
      case "scrub":
        if (!counting && day.phase !== "ready") return false;
        day.phase = "scrubbed";
        say("scrub", "Scrubbed. The rocket will be there tomorrow.", "warn");
        return true;
      case "poll":
        if (!counting || (day.poll && day.poll.asked < stations.length * EACH)) return false;
        Object.assign(day, { poll: { asked: 0, said: {} }, overruled: [] });
        say("ask", "Asking the room.");
        return true;
      case "overrule": {
        const noes = stations.filter(({ id }) => day.poll?.said[id] === "no" && !day.overruled.includes(id));
        if (!counting || !noes.length) return false;
        day.overruled = [...day.overruled, ...noes.map(({ id }) => id)];
        say("note", `You overruled ${noes.map(({ id }) => nameOf(id)).join(" and ")}.`, "warn");
        return true;
      }
      case "commit":
        if (!counting || day.time < -LAST_STOP - 0.01 || !count.cleared()) return false;
        Object.assign(day, { phase: "final", held: null });
        say("commit", "You have it. Ten seconds.");
        return true;
      case "pressure":
        if (!counting || ground.pressing === order.on) return false;
        ground.pressing = order.on;
        say("note", order.on ? `Tanks: pressing to ${PRESSURE.flying} bar.` : "Tanks: letting the pressure off.", "plain", "tanks");
        return true;
      case "power":
        if (!counting || ground.internal === order.on || ground.swapping > 0) return false;
        ground.internal = order.on;
        say("note", order.on ? "Power: it’s on its own." : "Power: back on the cable.", "plain", "power");
        return true;
      case "mend": {
        if (!counting || !mend(order.with, ground)) return false;
        const said = { horn: "Range: two on the horn.", vent: "Tanks: cycling the vent.", bleed: "Engines: more cold going through.", swap: "Power: changing the battery.", in: "Guidance: listening to all three again.", "out-0": "Guidance: A’s left out.", "out-1": "Guidance: B’s left out.", "out-2": "Guidance: C’s left out." }[order.with];
        say("note", said, "plain", ({ horn: "range", vent: "tanks", bleed: "engines", swap: "power" } as const)[order.with as "horn"] ?? "guidance");
        return true;
      }
      case "throttle": {
        const to = Math.min(1, Math.max(LEAST, order.to));
        if (day.phase !== "burn" || throttle.asked === to) return false;
        Object.assign(throttle, { asked: to, since: day.time });
        return true;
      }
      case "part":
        if (day.phase !== "parting" || day.since.parted !== null || day.since.cut! < 0.6) return false;
        air.part();
        return true;
      case "end":
        if (!inTheAir(day)) return false;
        lose("ended", `You ended it, at ${howHigh(day.body.height)}.`);
        return true;
    }
  };

  const mission = {
    day,
    seed,
    gentle,
    /** What it's been told so far, and on which beat. */
    given,
    beats: () => beats,
    /** How everything stands with each station right now. */
    stations: (): Station[] => answers(day.ground, rocket),
    /** Whether the big button does anything. */
    cleared: count.cleared,
    hear(listener: (entry: Entry) => void) {
      heard.add(listener);
      return () => void heard.delete(listener);
    },
    /** Moves everything on. What's less than a beat is owed until there's a whole one. */
    step(seconds: number) {
      day.ahead += seconds;
      for (let long = BEAT; ; beat(), (day.ahead -= long)) {
        long = asleep() ? LONG : BEAT;
        if (day.ahead < long - 1e-9) break;
      }
      day.ahead = Math.max(0, day.ahead);
    },
    /** Does as it's told, if it can be done now. */
    order(order: Order): boolean {
      const on = beats;
      const done = obey(order);
      if (done) given.push([on, order]);
      return done;
    },
    /** Goes through a day again, from the start to where it was left. */
    again(orders: readonly Given[], until: number) {
      for (const [on, order] of [...orders, null].map((each) => each ?? ([until, null] as const))) {
        while (beats < Math.min(on, until)) beat();
        if (order && !mission.order(order)) return false;
      }
      return true;
    },
  };
  return mission;
}
