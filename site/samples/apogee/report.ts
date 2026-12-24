import { kilometres, minutes, whole } from "./clock.js";
import type { Cause, Day } from "./day.js";
import { orbitOf } from "./flight.js";
import { CHARGE } from "./ground.js";
import { rocketOf, type RocketId } from "./rockets.js";
import { nameOf, type StationId } from "./stations.js";

/** A moment of it: seconds, metres up, metres a second, share of the load it stands, times its weight, how far round the world, and how hard the engines went. */
export type Point = [time: number, height: number, speed: number, strain: number, felt: number, round: number, push: number];
export type Mark = { time: number; name: string };
/** What's kept of a flight. */
export type Flight = {
  id: number;
  rocket: RocketId;
  cargo: number;
  seed: number;
  gentle: boolean;
  ended: "orbit" | "lost" | "scrubbed";
  cause: Cause | null;
  time: number;
  holds: number;
  overruled: StationId[];
  strain: number;
  felt: number;
  /** Lowest and highest above the ground, in metres. */
  orbit: [number, number] | null;
  /** What was left in the second stage, and in the battery, in per cent. */
  left: number;
  battery: number;
  wind: number;
  said: string;
  marks: Mark[];
  points: Point[];
};

const round = (value: number, places = 0) => Number(value.toFixed(places));
const MARKS: Partial<Record<string, string>> = { liftoff: "Liftoff", "max-q": "Hardest push", part: "Parted", light: "Second stage", coast: "Engine off", orbit: "In orbit", lost: "Lost", "engine-out": "Engine out" };

/** Writes down a day that's over, or as good as. */
export function recordOf(day: Day, { id, seed, gentle }: { id: number; seed: number; gentle: boolean }): Flight {
  const { trace, body, most, ground } = day;
  // A line of a hundred points is as good as one of a thousand.
  const each = Math.max(1, Math.ceil(trace.length / 110));
  const { perigee, apogee } = orbitOf(body);
  const ended = day.phase === "orbit" ? "orbit" : day.phase === "scrubbed" ? "scrubbed" : "lost";
  const marks = day.log.filter(({ what }) => MARKS[what]).map(({ what, at }) => ({ name: MARKS[what]!, time: secondsOf(at) }));
  return {
    id, seed, gentle, ended, rocket: day.rocket.id, cargo: round(day.cargo), cause: ended === "orbit" || ended === "scrubbed" ? null : (day.cause ?? "short"),
    time: round(day.time, 1), holds: day.holds, overruled: day.overruled, strain: round(most.strain, 3), felt: round(most.felt, 2),
    orbit: ended === "orbit" ? [round(perigee), round(apogee)] : null, left: round((body.left[1] ?? 0) * 100, 1), battery: round(ground.battery), wind: round(ground.wind),
    said: day.log.findLast(({ what }) => what === ended || what === "lost" || what === "scrub")?.text ?? "", marks,
    points: trace.filter((_, index) => index % each === 0 || index === trace.length - 1).map((at) => [round(at.time), round(at.height), round(at.speed), round(at.strain, 3), round(at.felt, 2), round(at.round, 7), round(at.push, 2)]),
  };
}
/** "T+01:14" → 74. */
const secondsOf = (at: string) => (at[1] === "−" ? -1 : 1) * at.slice(2).split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

export const reasons: Record<Cause, string> = {
  air: "It was going too fast while there was still air to go through, and the air won.",
  warm: "The engines were lit before they were cold enough. Cold propellant in a warm engine boils, and then it isn’t an engine.",
  burst: "The vent was stuck and nobody opened it. The oxygen kept boiling, and the tank gave before the valve did.",
  dark: "The battery went flat on the way up. Without it, it can’t tell which way that is.",
  stuck: "The first stage was empty and still holding on. The second can’t lift both.",
  short: "It ran out before it was fast enough. Too much to carry, or too much spent on the way.",
  ended: "You ended it yourself, which is what the switch is for.",
};

export function verdict({ ended, cause, orbit, time }: Flight): { say: string; why: string; tone: "good" | "bad" | "warn" } {
  if (ended === "orbit") {
    const [low, high] = orbit!;
    return { tone: "good", say: high - low < 15e3 ? "In orbit, and nearly a circle." : "In orbit.", why: `It goes round at ${kilometres(low)} by ${kilometres(high)} km, and it will for years.` };
  }
  if (ended === "scrubbed") return { tone: "warn", say: "It stayed on the ground.", why: "Nothing was lost but a day. Most of the good ones have done it." };
  return { tone: "bad", say: time < 0 ? "It never left." : `Lost after ${minutes(time)}.`, why: reasons[cause!] };
}

/** The same day, for the end of an address, and how it went for whoever sends it. */
export function addressOf({ seed, rocket, cargo, gentle, ended, left, time }: Flight) {
  const much = ended === "orbit" ? round(left, left < 2 ? 1 : 0) : Math.max(0, round(time));
  return `#seed=${seed}&rocket=${rocket}&cargo=${cargo}${gentle ? "&gentle" : ""}&theirs=${ended}:${much}`;
}

/** How many seconds of the first stage it was held back, and what the engines gave on average over all of it. */
export function heldBack({ points, marks }: Pick<Flight, "points" | "marks">): { seconds: number; mean: number } {
  const until = marks.find(({ name }) => name === "Parted" || name === "Lost")?.time ?? Infinity;
  const first = points.filter(([time, , , , , , push]) => time > 0 && time < until - 2 && push > 0.5);
  if (first.length < 2) return { seconds: 0, mean: 1 };
  const each = (first.at(-1)![0] - first[0][0]) / (first.length - 1);
  return { seconds: Math.round(first.filter((point) => point[6] < 0.94).length * each), mean: first.reduce((sum, point) => sum + point[6], 0) / first.length };
}

type Tip = [id: string, say: string, when?: boolean];
/** Everything there is to say about a flight, what mattered most first. */
function worthSaying(flight: Flight): Tip[] {
  const { cause, ended, strain, overruled, holds, left, battery, orbit, wind, cargo } = flight;
  const { name, cargo: [, usual, most], limits } = rocketOf(flight.rocket);
  const up = ended === "orbit";
  const eased = heldBack(flight);
  const why: Record<Cause, Tip[]> = {
    air: [
      ["wind", `There were ${wind} m/s aloft and ${name} stands ${limits.wind}. Wind blows over; wait for it.`, wind > limits.wind],
      ["early", "Bring the lever down when the load gets to 80 %. The needle answers a moment late, so be early."],
      ["blows", "The wind comes in blows. Keep ten in hand and it can have one without breaking anything."],
      ["top", `What stands on top bends it. With ${whole(usual)} kg or less there’s more to spare when the air pushes.`, cargo > usual],
    ],
    short: [
      ["heavy", `Take less. ${name} is happiest at ${whole(usual)} kg.`, cargo > usual],
      ["eased", `The engines were held back for ${eased.seconds} seconds, and each of them costs propellant. Go back to full as soon as the needle falls.`, eased.seconds > 20],
      ["late", "Only ease it where the air pushes, about a minute in. Before and after, it wants everything."],
    ],
    warm: [["cold", `Look at the engine before you press. It wants 125 kelvin; the bleed gets it there quicker.`], ["overcold", "Engines said no for a reason. Ask the room again when the needle’s in the green."]],
    burst: [["vent", "When the vent sticks, cycle it. The first time doesn’t always take, and the second does."], ["bar", "Past 4.6 bar there’s no hurry like it. Everything else can wait."]],
    stuck: [["by hand", "If they don’t part by themselves within two seconds, the switch is yours. It’s worth having your hand on it."], ["gold", "When it’s urgent, the gold button does it as well. D is quicker still."]],
    dark: [["leak", `It leaks when it leaks. Hold, change the battery, and leave with more than ${CHARGE} %.`], ["cable", "The cable’s free. Stay on it until T−00:30."]],
    ended: [["alone", "Leave the last switch alone until there’s a reason. You’ll know it."], ["trust", "Up to a hundred per cent it holds. It’s built for it, even if nobody at the console is."]],
  };
  return [
    ...(cause ? why[cause] : []),
    ["overruled", `You overruled ${overruled.map(nameOf).join(" and ").toLowerCase()}. ${up ? "You got away with it." : "They usually have a point."}`, overruled.length > 0],
    ["close", `The air took it to ${whole(strain * 100)} % of what it stands. One blow more and this would be a different report.`, up && strain > 0.96],
    ["held", `The needle never got past ${whole(strain * 100)} %, and the engines were held back for ${eased.seconds} seconds all the same. Let it come up to 85.`, up && strain < 0.8 && eased.seconds > 15],
    ["more", `There was ${whole(left)} % left in the second stage. It could have taken more.`, up && left > 5 && cargo < most],
    ["spare", "It got there with nothing to spare. A few kilos less, or a few seconds less with the engines eased.", up && left < 1.2],
    ["round", "A rounder orbit wants more left over for the last push.", up && orbit![1] - orbit![0] > 30e3],
    ["battery", `It had ${battery} % in the battery at the end. Stay on the cable until T−00:30.`, ended !== "lost" && battery < 50],
    ["holds", `${holds} holds. Mend things when they’re said, and you won’t need them.`, holds > 2],
    ["window", "The window’s twelve minutes. Start with the station that takes longest.", ended === "scrubbed"],
    ["tomorrow", "It’s the same rocket tomorrow, and other weather.", ended === "scrubbed"],
    ["most", `${name} says it can lift ${whole(most)} kg. It can, if you’re careful with it.`, up && cargo >= usual && cargo < most],
    ["other", "Try another rocket. They don’t fly alike.", up],
    ["back", "Let the lever up as soon as the needle falls. That’s where the last few kilos are.", up],
    ["send", "Send somebody this day, and see how much they have left.", up],
    ["same", "Fly the same day again. You know by now what goes wrong in it.", !up],
    ["hands", "D does whatever’s in gold, H holds, and the arrows move the lever."],
    ["paper", "Watch the paper on the way up. It shows what’s coming before the needle does.", !up],
  ].filter((tip) => tip[2] !== false) as Tip[];
}

/** Three things to try next time, at the most, and never what was said the last time. `book` is every flight there is, the latest first. */
export function tips(flight: Flight, book: readonly Flight[] = []): string[] {
  let said: string[] = [];
  let now: Tip[] = [];
  const before = book.slice(book.findIndex(({ id }) => id === flight.id) + 1 || book.length);
  for (const each of [...before].reverse().concat(flight)) {
    now = worthSaying(each).filter(([id]) => !said.includes(id)).slice(0, 3);
    said = now.map(([id]) => id);
  }
  return now.map(([, say]) => say);
}
