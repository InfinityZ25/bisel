import { clock, howHigh, whole } from "./clock.js";
import { turnOf, type Day, type Order } from "./day.js";
import { RADIUS, wayOf } from "./flight.js";
import { LAST_STOP, RECYCLED, full, loaded } from "./ground.js";
import type { Shown } from "./run.js";
import { nameOf, stations as all, type Station } from "./stations.js";

/** What there is to do now, in a line, and the one button for it. */
export type Next = {
  say: string;
  why?: string;
  act?: { label: string; order?: Order; /** Somewhere to go instead: the part of the console where it's done, or afterwards. */ to?: "room" | "rocket" | "keys" | "report" | "aboard" | "skip" | "on" };
  /** And something else to do, that isn't the point of it. */
  also?: { label: string; to: "report" };
  tone?: "good" | "warn" | "bad";
};

/** For how long after it's lost nobody says a word. */
export const SILENCE = 1.5;
const report = { label: "Read the report", to: "report" } as const;
/** As the report has it: no more places than there is any use for. */
const tidy = (much: number) => Number(much.toFixed(much < 2 ? 1 : 0));
const sentence = { orbit: (much: number) => `They got to orbit with ${much} % left.`, lost: (much: number) => `They lost it after ${whole(much)} seconds.`, scrubbed: () => "They never left the ground." };

/** The mission as someone beside you would put it. It never says two things at once. */
export function next(day: Day, stations: Station[], cleared: boolean, { still = null, theirs = null }: Partial<Pick<Shown, "still" | "theirs">> = {}): Next {
  const { phase, time, body } = day;
  if (still === "left") return { say: `${day.rocket.name} is at ${clock(time)}.`, why: "Just as you left it.", act: { label: "Carry on", to: "on" } };
  if (still) return { ...now(day, stations, cleared), act: { label: "Carry on", to: "on" } };
  if (phase === "ready" && theirs) return { say: "Somebody sent you this day.", why: `The same wind, and the same things go wrong. ${sentence[theirs.ended](theirs.much)}`, act: { label: "Start the count", order: { do: "start" } } };
  const say = now(day, stations, cleared);
  return phase === "orbit" && theirs ? { ...say, why: theirs.ended === "orbit" ? `${tidy((body.left[1] ?? 0) * 100)} % left, and they had ${theirs.much}.` : sentence[theirs.ended](theirs.much) } : say;
}

function now(day: Day, stations: Station[], cleared: boolean): Next {
  const { phase, time, body, flow, throttle } = day;
  if (phase === "ready") return { say: `${day.rocket.name} is on the pad.`, why: "Three minutes from here to the sky. Everything has to be full, cold and charged by then.", act: { label: "Start the count", order: { do: "start" } } };
  if (phase === "count") return counting(day, stations, cleared);
  if (phase === "final") {
    const no = stations.find(({ says }) => says === "no");
    if (no) return { say: `${nameOf(no.id)}: no go.`, why: `${no.why.replace(/ It blows over.*/, "")} Hold it, or trust it.`, tone: "bad", act: { label: "Hold the count", order: { do: "hold" } } };
    return { say: day.since.ignition === null ? "It’s going." : "Engines up.", why: "Hold still stops it, until it moves." };
  }
  if (phase === "burn") {
    const load = `${whole(flow.strain * 100)} % of what it stands.`;
    // The wind comes in blows. What was so a second ago still counts, or it would say one thing and then another.
    const lately = Math.max(flow.strain, day.trace.at(-1)?.strain ?? 0);
    if (lately > 0.86) return { say: "It’s pushing hard against the air.", why: `${load} Bring the lever down, or trust it.`, tone: flow.strain > 0.94 ? "bad" : "warn" };
    if (day.past) return throttle.asked < 0.95 ? { say: "Out of the thick of it.", why: "It needs all of its engines now.", act: { label: "Back to full", order: { do: "throttle", to: 1 } } } : { say: "Out of the thick of it.", why: "Nothing left to push against. Let it run." };
    if (time < 8) return { say: "Liftoff.", why: "Nothing to do but watch." };
    if (throttle.asked < 0.95 && lately < 0.74 && time - throttle.since > 1.5 && time > 30) return { say: "There’s room again.", why: "Each second eased costs propellant. Give it some back." };
    return { say: "First stage.", why: "Fast and low is what breaks it. Keep the needle out of the red." };
  }
  if (phase === "parting") return day.stuck && day.since.parted === null ? { say: "It hasn’t let go.", why: "Part the stages by hand, now.", tone: "bad", act: { label: "Part them", order: { do: "part" } } } : { say: "Engines off.", why: "They come apart, and the second one lights." };
  if (phase === "climb") {
    const { lands } = wayOf(body);
    return { say: "Second stage.", why: lands === null ? "If it stopped now it would stay up, but not for long. Nearly there." : `If it stopped now it would come down ${whole(Math.round((lands * RADIUS) / 1e5) * 100)} km from here. It’s all speed from now on.` };
  }
  if (phase === "coast") return { say: "Coasting.", why: "Half way round the world with the engine off. It lights once more on the far side.", act: { label: "To the far side", to: "skip" } };
  if (phase === "kick") return { say: "Lit again.", why: "One small push, to stay up." };
  if (phase === "falling") return { say: "Not fast enough.", why: `It’s coming back down, ${howHigh(body.height)} up. There’s nothing left to do it with.`, tone: "bad", act: report };
  if (phase === "orbit") return { say: "In orbit.", why: "Wren’s up here. She’s going to the Moon.", tone: "good", act: { label: "Go aboard", to: "aboard" }, also: report };
  // The first thing anyone sees is that the numbers stop. Then somebody says it.
  if (phase === "lost") return day.since.lost! < SILENCE ? { say: "" } : { say: `Lost at ${clock(time)}.`, why: day.log.findLast(({ what }) => what === "lost")?.text, tone: "bad", act: report };
  return { say: "Not today.", why: day.log.at(-1)?.text, act: report };
}

function counting(day: Day, stations: Station[], cleared: boolean): Next {
  const { ground, held, poll } = day;
  const left = -day.time;
  const turn = turnOf(day, all.length);
  if (turn) {
    const { id, name } = all[turn.index];
    const answer = poll!.said[id];
    if (!turn.answered || !answer) return { say: `${name}?`, why: all[turn.index].watches };
    return { say: `${name}: ${answer === "go" ? "go." : "no go."}`, why: stations[turn.index].why, tone: answer === "go" ? "good" : "bad" };
  }
  const mendable = stations.find(({ says, remedies }) => says === "no" && remedies);
  if (mendable) {
    const [first, ...more] = mendable.remedies!;
    return { say: `${nameOf(mendable.id)}: no go.`, why: mendable.why, tone: "bad", act: more.length ? { label: "See which", to: "room" } : { label: first.label, order: { do: "mend", with: first.id } } };
  }
  const tone = held ? "warn" : undefined;
  if ((full(ground) || left <= RECYCLED + 15) && !ground.pressing) return { say: "Press the tanks.", why: "The switch under the first glass. It has to be on by T−00:20.", act: { label: "To the switches", to: "keys" }, tone };
  if (left <= RECYCLED + 10 && !ground.internal && ground.swapping <= 0) return { say: "Put it on its own power.", why: "The switch under the second glass, by T−00:20.", act: { label: "To the switches", to: "keys" }, tone };
  if (held && !held.own) return { say: "Holding.", why: held.why, tone: "warn", act: { label: "Go on", order: { do: "resume" } } };
  const refusing = stations.filter(({ id }) => poll?.said[id] === "no" && !day.overruled.includes(id));
  if (refusing.length) return { say: `${refusing.map(({ id }) => nameOf(id)).join(" and ")} said no.`, why: `${refusing[0].why} Wait for it, or overrule them.`, tone: "bad", act: { label: "See the room", to: "room" } };
  if (cleared) return left <= LAST_STOP + 0.01 ? { say: "It’s yours.", why: "Lift the glass, and press. Ten seconds later it goes, or it doesn’t.", act: { label: "To the button", to: "keys" } } : { say: "All six are go.", why: "It stops by itself at ten seconds, and waits for you.", tone: "good" };
  if (stations.every(({ says }) => says === "go")) return { say: "Everyone looks ready.", why: "It won’t leave until all six have said go.", act: { label: "Ask the room", order: { do: "poll" } } };
  if (!full(ground)) return { say: loaded(ground) < 0.02 ? "The count’s running." : "Filling the tanks.", why: `${whole(loaded(ground) * 100)} % in. Something always goes wrong about now.` };
  const waiting = stations.find(({ says }) => says !== "go")!;
  return { say: `Waiting for ${nameOf(waiting.id).toLowerCase()}.`, why: waiting.why };
}
