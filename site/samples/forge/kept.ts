/* What's kept between two visits, read back with one eyebrow up: another version may have written it, or nobody. */
import type { DateString } from "@bisel/react";

import { opening, type Fire, type State, type Step } from "./act.js";
import type { Interval, Rest, Rounds } from "./clock.js";
import { allPlates } from "./iron.js";
import type { Session, SetDone } from "./strength.js";

const number = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isSet = (value: unknown): value is SetDone => {
  const set = value as SetDone | null;
  return typeof set === "object" && set !== null && typeof set.lift === "string" && ["squat", "bench", "deadlift", "press", "row", "front", "romanian", "close", "curl"].includes(set.lift) && number(set.weight) && number(set.reps) && number(set.effort);
};
const isDay = (value: unknown): value is DateString => typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value));

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isLift = (value: unknown) => isSet({ lift: value, weight: 0, reps: 0, effort: 0 });
const plates = (value: unknown[]) => Array.isArray(value) && value.every((kg) => allPlates.includes(kg as number));
/** What each thing has to be. What isn't here only has to be of the kind it was at the start. */
const checks: { [Key in keyof State]?: (value: never) => boolean } = {
  today: isDay, start: isDay,
  first: (value: Record<string, unknown>) => isObject(value) && Object.keys(opening().first).every((lift) => number(value[lift])),
  own: (value: Session[]) => Array.isArray(value) && value.every((each) => isObject(each) && isDay(each.day) && number(each.minutes) && Array.isArray(each.sets) && each.sets.every(isSet)),
  moved: (value: Record<string, unknown>) => isObject(value) && Object.values(value).every(isDay),
  stack: plates,
  laden: isLift, lift: isLift,
  plates: (value: unknown[]) => plates(value) && value.length > 0,
  bar: (value: unknown) => number(value) && value > 0 && value < 60,
  done: (value: unknown[]) => Array.isArray(value) && value.every(isSet),
  reps: (value: unknown) => value === null || number(value),
  effort: (value: unknown) => value === null || number(value),
  rest: (value: Rest | null) => value === null || (number(value?.from) && number(value?.until)),
  resting: (value: unknown) => number(value) && value >= 15 && value <= 900,
  interval: (value: Interval | null) => value === null || (isObject(value) && [value.from, value.work, value.rest, value.rounds].every(number)),
  rounds: (value: Rounds) => isObject(value) && [value.work, value.rest, value.rounds].every(number),
  fire: (value: Fire | null) => value === null || (isObject(value) && number(value.at) && isSet(value.set) && isSet(value.before) && isDay(value.before.day)),
  cues: (value: Record<string, unknown>) => isObject(value) && Object.values(value).every((cue) => typeof cue === "string"),
};
const fine = (key: keyof State, value: unknown, plain: State) => {
  const check = checks[key] as ((value: unknown) => boolean) | undefined;
  return check ? check(value) : typeof value === typeof plain[key];
};

/** What was kept, if it still makes sense, and the last things that can be taken back. Anything that doesn't is what it was at the start. */
export function revive(text: string | null): { state: State; steps: Step[] } | null {
  if (!text) return null;
  try {
    const kept: unknown = JSON.parse(text);
    if (!isObject(kept) || kept.version !== 1) return null;
    const plain = opening();
    const keys = Object.keys(plain) as (keyof State)[];
    const state = { ...plain, ...Object.fromEntries(keys.filter((key) => kept[key] !== undefined && fine(key, kept[key], plain)).map((key) => [key, kept[key]])) };
    const isStep = (step: unknown): step is Step => isObject(step) && typeof step.name === "string" && isObject(step.was) && Object.entries(step.was).every(([key, value]) => keys.includes(key as keyof State) && fine(key as keyof State, value, plain));
    const steps = Array.isArray(kept.steps) ? kept.steps : [];
    // One that can't be read has taken everything before it along.
    return { state, steps: steps.slice(steps.findLastIndex((step) => !isStep(step)) + 1) };
  } catch {
    return null;
  }
}
