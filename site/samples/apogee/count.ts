import type { Chance } from "./chance.js";
import { clock } from "./clock.js";
import { EACH, THINKS, type Cause, type Day, type Say, type Tone } from "./day.js";
import { flowOf, newBody } from "./flight.js";
import { COLD, HARSH, IGNITION, LAST_STOP, RECYCLED, full, spoil, wear } from "./ground.js";
import type { FaultKind } from "./rockets.js";
import { answers, stations, type StationId } from "./stations.js";

/* The three minutes before it leaves: what each second of them does, what this day has in store, and what the count won't go past without. */

export type Count = ReturnType<typeof createCount>;
export type Lose = (cause: Cause, text: string) => void;

export function createCount(day: Day, luck: Chance, { say, lose, gentle }: { say: Say; lose: Lose; gentle: boolean }) {
  const { rocket, cargo } = day;
  const kinds = Object.keys(rocket.faults) as FaultKind[];
  const windows: Record<FaultKind, [number, number]> = { boat: [150, 40], valve: [140, 80], chill: [105, 100], sensor: [120, 45], battery: [100, 40], wind: [130, 25] };
  const due = (gentle ? [luck.of(["boat", "valve"] as const)] : kinds.filter((kind) => luck.happens(rocket.faults[kind])).slice(0, 3)).map((kind) => ({ kind, at: -luck.between(...windows[kind]) }));
  if (!due.length) due.push({ kind: luck.of(kinds), at: -luck.between(110, 60) });
  const gust = !gentle && luck.happens(0.14);
  const tells: Record<FaultKind, [string, StationId]> = {
    valve: ["Tanks: the vent’s stuck. Pressure’s climbing.", "tanks"],
    wind: ["Weather: it’s picking up aloft.", "weather"],
    sensor: ["Guidance: one of the gauges disagrees.", "guidance"],
    chill: ["Engines: they’re hardly getting colder.", "engines"],
    battery: ["Power: the battery’s running out of somewhere.", "power"],
    boat: ["Range: a boat, where the first stage comes down.", "range"],
  };

  const hold = (why: string, own: boolean) => {
    if (day.held) return;
    day.held = { why, own, since: day.ground.since };
    if (!own) day.holds += 1;
    say("hold", own ? why : `Hold. ${why}`, own ? "plain" : "warn");
  };
  const go = () => {
    day.held = null;
    say("resume", "The count goes on.");
  };
  const sendBack = (to: number, text: string, tone: Tone) => {
    say("recycle", text, tone);
    Object.assign(day, { phase: "count", time: -to, poll: null, overruled: [] });
    day.since.ignition = null;
    day.throttle.now = 0;
    day.held = { why: `Back at ${clock(-to)}.`, own: false, since: day.ground.since };
  };
  const shutDown = (text: string) => {
    say("abort", text, "warn");
    sendBack(90, "Back to a minute and a half, to cool them down again.", "warn");
    Object.assign(day.ground, { engine: 240, pressing: false });
  };
  /** What it won't go past without. It waits by itself, and goes on by itself. */
  const lacks = (left: number): string | null => {
    if (left <= RECYCLED && !full(day.ground)) return "Waiting for the tanks.";
    if (left <= 20 && !day.ground.pressing) return "Waiting for the pressure switch.";
    if (left <= 20 && !day.ground.internal) return "Waiting for it to go on its own power.";
    return null;
  };
  const cleared = () => {
    const said = day.poll?.said ?? {};
    return stations.every(({ id }) => said[id] === "go" || (said[id] === "no" && day.overruled.includes(id)));
  };

  /** They're called one after the other, and each thinks for a moment. Afterwards they still change their minds. */
  const ask = (poll: NonNullable<Day["poll"]>, seconds: number) => {
    const now = answers(day.ground, rocket);
    const before = poll.asked;
    poll.asked += seconds;
    const passed = (at: number) => before <= at && poll.asked > at;
    stations.forEach(({ id, name }, index) => {
      const { says, why } = now[index];
      if (passed(index * EACH)) say("call", `${name}?`, "plain", id);
      if (passed(index * EACH + THINKS)) {
        poll.said[id] = says === "go" ? "go" : "no";
        say(says === "go" ? "go" : "no", `${name}: ${says === "go" ? "go" : says === "busy" ? "not yet" : "no go"}.`, says === "go" ? "good" : "bad", id);
        if (index === stations.length - 1 && cleared()) say("all-go", "All stations are go.", "good");
      } else if (poll.said[id] === "go" && says !== "go") {
        poll.said[id] = "no";
        say("no", `${name}: no go. ${why}`, "bad", id);
      } else if (poll.said[id] === "no" && says === "go" && poll.asked > stations.length * EACH) {
        poll.said[id] = "go";
        say("go", `${name}: go.`, "good", id);
        if (cleared()) say("all-go", "All stations are go.", "good");
      }
    });
  };

  function step(seconds: number) {
    const { ground } = day;
    const before = day.time;
    for (const news of wear(ground, rocket, luck, seconds, ground.ox[0] > 0.4 && -before < 110)) {
      if (news === "burst") return lose("burst", "The oxygen tank let go.");
      if (news === "loaded") say("fixed", "Tanks: full, and topping up.", "good", "tanks");
      if (news === "lull") say("fixed", "Weather: it’s dropping.", "good", "weather");
      if (news === "clear") say("fixed", "Range: they’re out of the way. They waved.", "good", "range");
      if (news === "vented") say("fixed", "Tanks: the vent’s breathing again.", "good", "tanks");
      if (news === "stuck again") say("fault", "Tanks: still stuck. Try again.", "warn", "tanks");
      if (news === "swapped") say("fixed", "Power: new battery in. It’s on the cable.", "good", "power");
    }
    if (day.poll) ask(day.poll, seconds);

    const had = day.window;
    day.window -= seconds;
    if (day.phase === "count") {
      for (const [left, text] of [[120, "Two minutes left to leave in today."], [60, "One minute left to leave in today."]] as const) if (had > left && day.window <= left) say("closing", text, "warn");
      if (day.window <= 0) {
        day.phase = "scrubbed";
        return say("scrub", "The window has closed. Not today.", "warn");
      }
    }
    if (day.held) {
      if (day.held.own && day.time < -LAST_STOP - 0.01 && !lacks(-day.time)) go();
      return;
    }

    day.time += seconds;
    const left = -day.time;
    if (Math.ceil(left - 1e-6) !== Math.ceil(-before - 1e-6) && left > 0) say("second", String(Math.ceil(left - 1e-6)));
    for (const each of due.splice(0)) {
      if (day.time < each.at) {
        due.push(each);
        continue;
      }
      spoil(each.kind, ground, rocket, luck);
      say("fault", tells[each.kind][0], "bad", tells[each.kind][1]);
    }

    if (day.phase === "count") {
      const lacking = lacks(left);
      if (lacking) return hold(lacking, true);
      if (left <= LAST_STOP) {
        day.time = -LAST_STOP;
        hold("The last stop. It goes no further without you.", true);
      }
      return;
    }
    if (gust && -before > 7.5 && left <= 7.5) ground.tends = rocket.limits.wind * 1.3, (ground.wind = rocket.limits.wind * 1.16);
    if (-before > 6 && left <= 6) say("note", "Water on.");
    if (-before > IGNITION && left <= IGNITION) {
      day.since.ignition = 0;
      say("ignition", "Ignition.");
    }
    if (day.since.ignition === null) return;
    day.since.ignition += seconds;
    // They come up one after the other, and all have to be there before it's let go of.
    day.throttle.now = Math.min(1, Math.max(0, (IGNITION - left - 0.15) / 1.7)) ** 1.6;
    day.flow = { ...flowOf(rocket, day.body, cargo, day.throttle.now, ground.wind), felt: 1 };
    if (-before > 1 && left <= 1 && ground.engine > COLD + 4) {
      if (ground.engine > HARSH || luck.happens(0.35)) return lose("warm", "They were lit too warm. It’s gone, and the pad with it.");
      return shutDown("The engines were too warm and shut themselves down.");
    }
    if (day.time < -1e-6) return;
    Object.assign(day, { phase: "burn", time: 0 });
    day.body = newBody([Math.min(ground.ox[0], ground.fuel[0]), Math.min(ground.ox[1], ground.fuel[1])]);
    say("liftoff", "Liftoff.", "good");
  }

  return { step, hold, go, sendBack, shutDown, lacks, cleared };
}
