import { RADIUS, type Body, type Flow } from "./flight.js";
import type { Ground } from "./ground.js";
import type { Rocket } from "./rockets.js";
import type { Remedy, StationId } from "./stations.js";

/** Where a day has got to. From "burn" on it's in the air. */
export type Phase = "ready" | "count" | "final" | "burn" | "parting" | "climb" | "coast" | "kick" | "falling" | "orbit" | "lost" | "scrubbed";
export type Tone = "plain" | "good" | "warn" | "bad";
/** What happened, for whoever makes a noise or a light of it. */
export type Happening = "start" | "hold" | "resume" | "recycle" | "fault" | "fixed" | "ask" | "call" | "go" | "no" | "all-go" | "second" | "closing" | "commit" | "ignition" | "abort" | "liftoff" | "max-q" | "cut-off" | "part" | "light" | "engine-out" | "stuck" | "coast" | "orbit" | "lost" | "scrub" | "note";
export type Entry = { id: number; at: string; text: string; tone: Tone; what: Happening; station?: StationId };
export type Say = (what: Happening, text: string, tone?: Tone, station?: StationId) => void;
export type Order =
  | { do: "start" | "hold" | "resume" | "recycle" | "scrub" | "poll" | "commit" | "part" | "end" | "overrule" }
  | { do: "pressure" | "power"; on: boolean }
  | { do: "throttle"; to: number }
  | { do: "mend"; with: Remedy };
/** Why it was lost, as far as anyone can tell. */
export type Cause = "air" | "warm" | "burst" | "dark" | "stuck" | "short" | "ended";
/** A moment of the flight, kept for afterwards. */
export type Trace = { time: number; height: number; speed: number; load: number; strain: number; felt: number; round: number; push: number };

export type Day = {
  rocket: Rocket;
  cargo: number;
  phase: Phase;
  /** Seconds since it left. Before that, negative. */
  time: number;
  /** Seconds gone since the last beat: too few to count yet, and enough to be seen. */
  ahead: number;
  /** Whether the count is going, and what stopped it. A hold of its own goes on again by itself. */
  held: { why: string; own: boolean; since: number } | null;
  /** How much longer they may leave today, in seconds. */
  window: number;
  ground: Ground;
  /** How long ago they were asked, and what they answered. null, not asked yet. */
  poll: { asked: number; said: Partial<Record<StationId, "go" | "no">> } | null;
  overruled: StationId[];
  body: Body;
  flow: Flow;
  /** What's asked of the engines and what they give, from 0 to 1. And what was last written down of it, and when it was last touched. */
  throttle: { asked: number; now: number; told: number; since: number };
  /** The most of each there has been. */
  most: { load: number; strain: number; felt: number; at: number };
  /** Seconds since each, by the day's clock. */
  since: { ignition: number | null; parted: number | null; lit: number | null; lost: number | null; cut: number | null; /** When it began to coast, by the flight clock. */ coasted: number };
  stuck: boolean;
  /** Whether the hardest push is behind it. */
  past: boolean;
  cause: Cause | null;
  holds: number;
  log: Entry[];
  trace: Trace[];
};

/** How little they can be eased to, and still burn. */
export const LEAST = 0.6;
/** The longest there is to leave, all holds included. */
export const WINDOW = 720;
export const inTheAir = ({ phase }: Pick<Day, "phase">) => ["burn", "parting", "climb", "coast", "kick", "falling"].includes(phase);

/** The poll: seconds from one station to the next, and how long each thinks about it. */
export const EACH = 0.95;
export const THINKS = 0.5;
/** Who's being asked now, and whether they've answered. */
export function turnOf({ poll }: Pick<Day, "poll">, many: number): { index: number; answered: boolean } | null {
  if (!poll) return null;
  const index = Math.floor(poll.asked / EACH + 1e-6);
  // Twentieths of a second don't add up to a round number. It's how many have had their turn that says it's over, and nothing else.
  if (index >= many) return null;
  return { index, answered: poll.asked - index * EACH >= THINKS };
}

/** The same day a moment later: where everything will have got to between the last beat and the next. For whoever draws it. */
export function glimpse(day: Day): Day {
  const { ahead, body, since, phase, held } = day;
  const flying = inTheAir(day) || phase === "orbit";
  const counting = phase === "final" || (phase === "count" && !held);
  if (!ahead || !(flying || counting || phase === "lost")) return day;
  const later = (at: number | null) => (at === null ? null : at + ahead);
  return {
    ...day,
    time: flying ? day.time + ahead : counting ? Math.min(-1e-3, day.time + ahead) : day.time,
    body: flying ? { ...body, height: body.height + body.up * ahead, round: body.round + (body.along / (RADIUS + body.height)) * ahead } : body,
    since: { ...since, ignition: later(since.ignition), parted: later(since.parted), lit: later(since.lit), lost: later(since.lost), cut: later(since.cut) },
  };
}
