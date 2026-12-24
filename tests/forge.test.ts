/* What Forge knows without a page: plates and sums, records, a plan that gives, clocks that are never counted. */
import { describe, expect, it, vi } from "vitest";

import { act, bestSoFar, historyOf, opening, pageOf, planOf, setNow, stepOf, takeBack, toLoad, turnOf, withStep, type Act, type State, type Step } from "../site/samples/forge/act.js";
import { chainOf, mondayOf, wornOn } from "../site/samples/forge/body.js";
import { clock, goOn, lengthOf, phaseAt, restLeft, stop } from "../site/samples/forge/clock.js";
import { COOLING, forged, heatAt, heatColor } from "../site/samples/forge/fire.js";
import { SLEEVE, fits, listed, nearest, plateOf, stackFor, thickness, totalOf, wayTo } from "../site/samples/forge/iron.js";
import { revive } from "../site/samples/forge/kept.js";
import { learn, makePlan } from "../site/samples/forge/plan.js";
import { alongBar, cameraFor, placeAt, project } from "../site/samples/forge/pose.js";
import { sleeveCamera } from "../site/samples/forge/sleeve-iron.js";
import { readings } from "../site/samples/forge/stats.js";
import { beats, reach, repsToBeat, type Session } from "../site/samples/forge/strength.js";
import { makeSwing, placeOn } from "../site/samples/forge/swing.js";
import { START, TODAY, year } from "../site/samples/forge/year.js";

const NOW = 1_800_000_000_000;
/** One thing after another, a second apart. */
const doAll = (state: State, ...acts: Act[]) => acts.reduce((state, doing, index) => act(state, doing, NOW + index * 1000), state);
const turn = (state: State) => turnOf(state, pageOf(planOf(state, historyOf(state)), state.today));

describe("plates", () => {
  it("makes a weight from the heaviest down, and says what's left over", () => {
    expect(stackFor(122.5, 20)).toEqual({ stack: [25, 25, 1.25], over: 0 });
    expect(stackFor(101, 20).over).toBe(1);
    expect(stackFor(100, 20, [20, 5]).stack).toEqual([20, 20]);
    expect(nearest(101, 20)).toBe(100);
    expect(nearest(10, 20)).toBe(20);
  });
  it("never puts on more than the bar has room for", () => {
    const { stack, over } = stackFor(900, 20);
    expect(thickness(stack)).toBeLessThan(SLEEVE);
    expect(over).toBeGreaterThan(0);
    expect(fits(stack, 25)).toBe(false);
  });
  it("finds the shortest way from what's on to what's wanted", () => {
    expect(wayTo([25, 20, 1.25], 122.5, 20)).toMatchObject({ off: [], on: [5] });
    expect(wayTo([25, 20, 1.25, 5], 112.5, 20)).toMatchObject({ off: [5], on: [] });
    expect(wayTo([25, 25], 60, 20)).toMatchObject({ off: [25, 25], on: [20] });
    expect(wayTo([], 20, 20)).toMatchObject({ off: [], on: [], stack: [] });
    expect(wayTo([20], 101, 20)).toBeNull();
    // Only the outside can be reached, so what comes off is always the end of it.
    for (const total of [40, 62.5, 87.5, 142.5, 200]) expect(totalOf(wayTo([20, 10, 5], total, 20)!.stack, 20)).toBe(total);
  });
  it("says them the way they're said", () => {
    expect(listed([25, 20, 5])).toBe("25, 20 and 5");
    expect(listed([25])).toBe("25");
  });
});

describe("records", () => {
  const best = { lift: "squat" as const, weight: 120, reps: 3, effort: 9, day: "2026-10-19" as const };
  it("only counts reps that were done", () => {
    expect(beats(122.5, 3, best)).toBe(true);
    expect(beats(122.5, 2, best)).toBe(false);
    expect(beats(200, 0, best)).toBe(false);
    expect(beats(200, 1, undefined)).toBe(false);
    expect(repsToBeat(110, best)).toBe(7);
    expect(repsToBeat(20, best)).toBeNull();
  });
  it("says one is within reach when it's what's asked for, or one more than that", () => {
    expect(reach({ lift: "squat", weight: 122.5 }, { weight: 122.5, reps: 3 }, best)).toBe(3);
    expect(reach({ lift: "squat", weight: 120 }, { weight: 120, reps: 3 }, best)).toBe(4);
    expect(reach({ lift: "squat", weight: 110 }, { weight: 110, reps: 3 }, best)).toBeNull();
    // After it has fallen nobody's asked to do it again.
    expect(reach({ lift: "squat", weight: 122.5 }, { weight: 112.5, reps: 3 }, { ...best, weight: 122.5 })).toBeNull();
    expect(reach({ lift: "squat", weight: 122.5, warm: true }, { weight: 122.5, reps: 3 }, best)).toBeNull();
    expect(reach({ lift: "curl", weight: 60 }, { weight: 60, reps: 3 }, { ...best, weight: 30 })).toBeNull();
  });
  it("never sends anyone under what they can't lift, or under much more than was asked", () => {
    // Good for 132 once. A 25 thrown on at the start makes 152.5.
    expect(reach({ lift: "squat", weight: 152.5 }, { weight: 122.5, reps: 3 }, best)).toBeNull();
    expect(reach({ lift: "squat", weight: 130 }, { weight: 122.5, reps: 3 }, best)).toBeNull();
    expect(reach({ lift: "squat", weight: 127.5 }, { weight: 122.5, reps: 3 }, best)).toBe(2);
    expect(reach({ lift: "bench", weight: 112.5 }, { weight: 75, reps: 6 }, { ...best, lift: "bench", weight: 77.5, reps: 5 })).toBeNull();
  });
});

describe("the year", () => {
  it("is the same every time, in order, and long enough", () => {
    const all = year();
    expect(all.length).toBeGreaterThan(120);
    expect(all.map(({ day }) => day)).toEqual(all.map(({ day }) => day).toSorted());
    expect(new Set(all.map(({ day }) => day)).size).toBe(all.length);
    expect(all.at(-1)!.day < TODAY).toBe(true);
  });
  it("gets stronger, not every week, and has a fortnight off in it", () => {
    const line = readings(year(), "squat");
    expect(line.at(-1)!.one - line[0].one).toBeGreaterThan(15);
    expect(line.some(({ one }, index) => index > 0 && one < line[index - 1].one)).toBe(true);
    const gaps = year().map(({ day }, index, all) => (index ? (Date.parse(day) - Date.parse(all[index - 1].day)) / 864e5 : 0));
    expect(Math.max(...gaps)).toBeGreaterThan(14);
  });
  it("keeps records for the four large lifts, and has few enough for one to matter", () => {
    const fell = year().flatMap(({ sets }) => sets.filter((set) => set.record));
    expect(fell.every(({ lift }) => ["squat", "bench", "deadlift", "press"].includes(lift))).toBe(true);
    expect(fell.length).toBeLessThan(45);
  });
});

describe("the plan", () => {
  const plan = (sessions: Session[], moved = {}) => makePlan({ start: START, today: TODAY, first: { squat: 140, bench: 90, deadlift: 170, press: 58, row: 88, front: 108, romanian: 130, close: 80, curl: 43 }, sessions, bar: 20, moved });
  const squats = (effort: number, reps = 6): Session => ({ day: START, slot: "0-0", minutes: 60, sets: plan([]).days[0].lifts[0].sets.map((set) => ({ ...set, lift: "squat", effort, reps: set.warm ? set.reps : reps })) });
  const later = (sessions: Session[]) => plan(sessions).days.find(({ slot }) => slot === "2-0")!.lifts[0];
  it("has three days in each of four weeks, and the heavy one in the third", () => {
    expect(plan([]).days).toHaveLength(12);
    const heavy = plan([]).days.map(({ lifts }) => Math.max(...lifts[0].sets.map(({ weight }) => weight)));
    expect(heavy[6]).toBe(Math.max(heavy[0], heavy[3], heavy[6], heavy[9]));
    expect(heavy[9]).toBeLessThan(heavy[6]);
  });
  it("takes some off when it was too hard, adds some when it was easy, and says why", () => {
    expect(later([squats(10)]).change).toBeLessThan(0);
    expect(later([squats(5)]).change).toBeGreaterThan(0);
    expect(later([squats(7)]).change).toBe(0);
    expect(plan([squats(10)]).lessons[0]).toMatchObject({ lift: "squat", slot: "0-0" });
    expect(plan([squats(10)]).lessons[0].why).not.toBe("");
  });
  it("gives when sets come up short, but never much at once", () => {
    const { most, why } = learn(140, squats(10, 3).sets, plan([]).days[0].lifts[0].sets);
    expect(why).toMatch(/came up short/);
    expect(most).toBeLessThan(140);
    expect(most).toBeGreaterThanOrEqual(133);
  });
  it("doesn't mind a day that's put off", () => {
    expect(plan([], { "2-1": "2026-11-19" }).days.find(({ slot }) => slot === "2-1")!.date).toBe("2026-11-19");
  });
});

describe("a session", () => {
  it("opens warm, one plate short of a record", () => {
    const state = opening();
    expect(turn(state)).toMatchObject({ number: 2, of: 4, extra: false, asked: { weight: 122.5, reps: 3 } });
    expect(toLoad(state, 122.5)).toMatchObject({ off: [], on: [5] });
  });
  it("writes down what's on the bar, and lights it when it's the best there has been", () => {
    const state = doAll(opening(), { type: "put", kg: 5 }, { type: "done" });
    expect(state.done.at(-1)).toMatchObject({ lift: "squat", weight: 122.5, reps: 3, record: true });
    expect(state.fire).toMatchObject({ at: NOW + 1000, before: { weight: 120, reps: 3 } });
    expect(state.rest).toEqual({ from: NOW + 1000, until: NOW + 1000 + 150_000 });
    expect(state.reps).toBeNull();
  });
  it("lights nothing for turning up", () => {
    const state = doAll(opening(), { type: "done" });
    expect(state.done.at(-1)).toMatchObject({ weight: 112.5 });
    expect(state.fire).toBeNull();
    expect(doAll(opening(), { type: "put", kg: 5 }, { type: "reps", reps: 2 }, { type: "done" }).fire).toBeNull();
  });
  it("goes on to the next lift by itself, and knows whose bar that still is", () => {
    const state = doAll(opening(), { type: "done" }, { type: "done" }, { type: "done" });
    expect(state).toMatchObject({ lift: "bench", laden: "squat", stack: [25, 20, 1.25] });
    const { asked } = turn(state);
    expect(asked).toMatchObject({ weight: 75, reps: 6 });
    // The bar of the squats is no bench press, and certainly not the best there's been.
    expect(reach(setNow(state, turn(state)), asked, bestSoFar(historyOf(state), state).bench)).toBeNull();
    const on = act(state, { type: "load", stack: toLoad(state, asked.weight).stack }, NOW);
    expect(on.laden).toBe("bench");
    expect(totalOf(on.stack, on.bar)).toBe(75);
  });
  it("loads the nearest under it when the plates there are can't make it", () => {
    const way = toLoad({ stack: [25, 20], bar: 20, plates: [20, 10] }, 75);
    expect(way.weight).toBe(60);
    expect(totalOf(way.stack, 20)).toBe(60);
  });
  it("has no records for somebody's first weeks", () => {
    const state = act(opening(), { type: "empty", first: { squat: 80, bench: 50, deadlift: 100, press: 35, row: 47, front: 62, romanian: 76, close: 43, curl: 23 } }, NOW);
    const later = doAll(state, { type: "done" }, { type: "done" }, { type: "done" }, { type: "put", kg: 20 }, { type: "done" }, { type: "put", kg: 5 }, { type: "done" });
    expect(later.done.filter((set) => !set.warm).length).toBeGreaterThan(1);
    expect(later.fire).toBeNull();
    expect(later.done.some((set) => set.record)).toBe(false);
  });
  it("doesn't call a warm-up with too much on it a warm-up", () => {
    const state = { ...opening(), done: [], stack: [25, 25] };
    expect(setNow(state, turn(state)).warm).toBeUndefined();
  });
  it("closes the day, goes on to the next one, and the plan knows", () => {
    const closed = doAll(opening(), { type: "done" }, { type: "note", note: "  Good. " }, { type: "finish" });
    expect(closed.own).toHaveLength(1);
    expect(closed.own[0]).toMatchObject({ day: TODAY, slot: "2-0", note: "Good." });
    expect(closed.rest).toBeNull();
    const next = doAll(closed, { type: "onward" });
    expect(next).toMatchObject({ today: "2026-11-18", lift: "deadlift", done: [], over: false });
    expect(planOf(next, historyOf(next)).days.find(({ slot }) => slot === "2-0")!.state).toBe("done");
  });
  it("writes the next four weeks when these are over", () => {
    let state = opening();
    for (let day = 0; day < 6; day++) state = doAll(state, { type: "done" }, { type: "finish" }, { type: "onward" });
    expect(state.start).toBe("2026-11-30");
    expect(state.today).toBe("2026-11-30");
    expect(pageOf(planOf(state, historyOf(state)), state.today)).toMatchObject({ slot: "0-0", state: "today" });
  });
  it("starts from nothing with somebody's own numbers", () => {
    const state = act(opening(), { type: "empty", first: { squat: 80, bench: 50, deadlift: 100, press: 35, row: 47, front: 62, romanian: 76, close: 43, curl: 23 } }, NOW);
    expect(historyOf(state)).toEqual([]);
    expect(pageOf(planOf(state, []), state.today)!.lifts[0].sets.at(-1)!.weight).toBeLessThan(80);
    expect(turn(state).asked.warm).toBe(true);
  });
  it("puts the flame where it belongs once a set has been put right", () => {
    const fell = doAll(opening(), { type: "put", kg: 5 }, { type: "done" });
    const wrong = act(fell, { type: "change", index: 4, set: { weight: 100 } }, NOW);
    expect(wrong.done[4]).toEqual({ lift: "squat", weight: 100, reps: 3, effort: 9 });
    expect(wrong.fire).toBeNull();
    // More than was written is still the best there has been, and it's that one that glows.
    const more = act(fell, { type: "change", index: 4, set: { reps: 4 } }, NOW);
    expect(more.done[4].record).toBe(true);
    expect(more.fire).toMatchObject({ at: fell.fire!.at, set: { weight: 122.5, reps: 4 } });
    // Another set is nothing to it.
    expect(act(fell, { type: "change", index: 3, set: { reps: 2 } }, NOW).fire).toEqual(fell.fire);
    expect(act(fell, { type: "drop", index: 4 }, NOW).fire).toBeNull();
  });
  it("writes a set put right after the day was closed where the day was written", () => {
    const closed = doAll(opening(), { type: "put", kg: 5 }, { type: "done" }, { type: "finish" }, { type: "change", index: 4, set: { reps: 2 } });
    expect(closed.own[0].sets[4]).toEqual({ lift: "squat", weight: 122.5, reps: 2, effort: 9 });
    expect(closed.over).toBe(true);
    expect(planOf(closed, historyOf(closed)).days.find(({ slot }) => slot === "2-0")!.session!.sets[4].reps).toBe(2);
  });
  it("comes back from being kept, and from rubbish", () => {
    const state = doAll(opening(), { type: "put", kg: 5 }, { type: "done" });
    expect(revive(JSON.stringify(state))).toEqual({ state, steps: [] });
    for (const rubbish of [null, "", "{", "[]", "7", "null", '{"version":2}']) expect(revive(rubbish)).toBeNull();
    const broken = revive(JSON.stringify({ ...state, stack: [25, "x"], done: [{ lift: "running" }], rest: { from: "yesterday" }, plates: [], bar: -4 }))!.state;
    expect(broken).toMatchObject({ stack: opening().stack, done: opening().done, rest: null, plates: opening().plates, bar: 20 });
    expect(broken.fire).toEqual(state.fire);
  });
});

describe("taking it back", () => {
  /** Played as the store does, with what can be undone kept beside it. */
  const play = (state: State, ...acts: Act[]) => acts.reduce(({ state, steps }, doing, index) => {
    const after = act(state, doing, NOW + index * 1000);
    const step = stepOf(state, doing, after);
    return { state: after, steps: step ? withStep(steps, step, 40) : steps };
  }, { state, steps: [] as Step[] });
  const back = ({ state, steps }: { state: State; steps: Step[] }, now = NOW + 20_000) => takeBack(state, steps.at(-1)!, now);
  it("undoes a set and leaves the note that was written after it", () => {
    const undone = back(play(opening(), { type: "done" }, { type: "note", note: "Left knee clicked on the third." }, { type: "cue", lift: "squat", cue: "Slower." }));
    expect(undone.done).toHaveLength(4);
    expect(undone.note).toBe("Left knee clicked on the third.");
    expect(undone.cues.squat).toBe("Slower.");
    // The rest was the set's own, and goes with it.
    expect(undone.rest).toBeNull();
  });
  it("undoes a plate and leaves the gym, and a rest that was skipped", () => {
    expect(back(play(opening(), { type: "put", kg: 5 }, { type: "gym", plates: [25, 20, 5] }))).toMatchObject({ stack: [25, 20, 1.25], plates: [25, 20, 5] });
    const skipped = back(play(opening(), { type: "done" }, { type: "put", kg: 5 }, { type: "rested" }));
    expect(skipped).toMatchObject({ stack: [25, 20, 1.25], rest: null });
    expect(skipped.done).toHaveLength(5);
  });
  it("takes a row of taps for one, and gives the plan its number back", () => {
    const { state, steps } = play(opening(), { type: "put", kg: 5 }, { type: "reps", reps: 1 }, { type: "reps", reps: 2 }, { type: "reps", reps: 3 });
    expect(steps.map(({ name }) => name)).toEqual(["5 on", "counting"]);
    expect(takeBack(state, steps[1], NOW)).toMatchObject({ reps: null, stack: [25, 20, 1.25, 5] });
  });
  it("doesn't start a rest again that would have been over", () => {
    const played = play(opening(), { type: "done" }, { type: "done" });
    expect(back(played, NOW + 2000).rest).toEqual({ from: NOW, until: NOW + 150_000 });
    expect(back(played, NOW + 400_000).rest).toBeNull();
  });
  it("still can after the phone was put away, as far as it can be read", () => {
    const { state, steps } = play(opening(), { type: "put", kg: 5 }, { type: "done" });
    const kept = revive(JSON.stringify({ ...state, steps }))!;
    expect(takeBack(kept.state, kept.steps.at(-1)!, NOW).done).toHaveLength(4);
    expect(revive(JSON.stringify({ ...state, steps: [{ name: "x", was: { stack: "heavy" } }, ...steps] }))!.steps).toHaveLength(2);
    expect(revive(JSON.stringify({ ...state, steps: 4 }))!.steps).toEqual([]);
  });
});

describe("a streak", () => {
  const week = (monday: string, count = 2) => Array.from({ length: count }, (_, day): Session => ({ day: new Date(Date.parse(monday) + day * 864e5).toISOString().slice(0, 10) as Session["day"], minutes: 1, sets: [{ lift: "squat", weight: 1, reps: 1, effort: 8 }] }));
  const mondays = Array.from({ length: 9 }, (_, index) => new Date(Date.parse("2026-01-05") + index * 7 * 864e5).toISOString().slice(0, 10));
  it("forgives a week once four have been kept, and not before", () => {
    const [kept, off] = [mondays.slice(0, 4).flatMap((monday) => week(monday)), mondays[5]];
    expect(chainOf([...kept, ...week(off)], off as never)).toMatchObject({ long: 5, spare: 0 });
    expect(chainOf([...week(mondays[0]), ...week(mondays[2])], mondays[2] as never)).toMatchObject({ long: 1 });
  });
  it("doesn't hold this week against anyone until it's over", () => {
    const { weeks, long } = chainOf([...week(mondays[0]), ...week(mondays[1], 1)], mondays[1] as never);
    expect(long).toBe(1);
    expect(weeks.at(-1)!.state).toBe("now");
  });
  it("begins on a Monday", () => expect(mondayOf("2026-11-22")).toBe("2026-11-16"));
});

describe("the body", () => {
  it("is warm after work and cools by the day", () => {
    const session: Session = { day: "2026-11-16", minutes: 60, sets: Array.from({ length: 5 }, () => ({ lift: "squat", weight: 120, reps: 3, effort: 9 })) };
    const days = [0, 1, 3, 7].map((by) => wornOn([session], `2026-11-${16 + by}`).quads.warm);
    expect(days).toEqual(days.toSorted((a, b) => b - a));
    expect(days[0]).toBeGreaterThan(0.6);
    expect(days[3]).toBeLessThan(0.15);
    expect(wornOn([session], "2026-11-16").chest).toMatchObject({ warm: 0, last: null, ready: null });
    expect(wornOn([session], "2026-11-16").quads.ready! > "2026-11-17").toBe(true);
  });
});

describe("clocks", () => {
  it("know what time it is after a sleep", () => {
    const rest = { from: NOW, until: NOW + 90_000 };
    expect(restLeft(rest, NOW)).toBe(90);
    expect(restLeft(rest, NOW + 89_001)).toBe(1);
    expect(restLeft(rest, NOW + 100_000)).toBe(-10);
    expect([clock(90), clock(5), clock(600)]).toEqual(["1:30", "0:05", "10:00"]);
  });
  it("go through every round, and stop where they're stopped", () => {
    const rounds = { work: 40, rest: 20, rounds: 3, from: NOW };
    const at = (seconds: number) => phaseAt(rounds, NOW + seconds * 1000);
    expect(at(0)).toMatchObject({ kind: "ready", left: 5 });
    expect(at(5)).toMatchObject({ kind: "work", round: 1, left: 40 });
    expect(at(50)).toMatchObject({ kind: "rest", round: 1, left: 15 });
    expect(at(66)).toMatchObject({ kind: "work", round: 2 });
    expect(at(lengthOf(rounds))).toMatchObject({ kind: "over" });
    const held = stop(rounds, NOW + 20_000);
    expect(phaseAt(held, NOW + 900_000).left).toBe(25);
    expect(phaseAt(goOn(held, NOW + 900_000), NOW + 901_000).left).toBe(24);
  });
});

describe("fire", () => {
  it("catches at once, cools for a minute, and is out after it", () => {
    expect(heatAt(-1)).toBe(0);
    expect(heatAt(1300)).toBeGreaterThan(0.9);
    const later = Array.from({ length: 59 }, (_, second) => heatAt(2000 + second * 1000));
    expect(later).toEqual(later.toSorted((a, b) => b - a));
    expect(heatAt(COOLING + 1500)).toBe(0);
    // What's thin goes first.
    expect(heatAt(20_000, 0.4)).toBeLessThan(heatAt(20_000, 1));
  });
  it("is red before it's yellow, and yellow before it's white", () => {
    const parts = (heat: number) => heatColor(heat).match(/\d+/g)!.map(Number);
    expect(parts(0.4)[0]).toBeGreaterThan(parts(0.4)[1] * 2.5);
    expect(parts(0.7)[1]).toBeGreaterThan(parts(0.7)[2] * 1.7);
    expect(Math.min(...parts(1))).toBeGreaterThan(200);
  });
  it("writes dark on what's too bright for white", () => {
    expect(forged(6).ink).toBe("white");
    expect(forged(10).ink).not.toBe("white");
  });
});

describe("the bar in the picture", () => {
  it("finds the place under a finger, wherever the picture is", () => {
    for (const stage of [{ width: 390, height: 260 }, { width: 900, height: 320 }]) {
      const camera = cameraFor(stage);
      const at = placeAt(camera, { x: 200, y: 120 });
      const back = project(camera, at);
      expect(back.x).toBeCloseTo(200);
      expect(back.y).toBeCloseTo(120);
      expect(alongBar(camera, project(camera, [0.3, 0, 0]))).toBeCloseTo(0.3);
    }
  });
  it("shows the end of the sleeve and all of the largest plate, however small the picture is", () => {
    for (const stage of [{ width: 84, height: 78 }, { width: 72, height: 67 }, { width: 280, height: 254 }]) {
      const camera = sleeveCamera(stage, 14);
      const [end, high, low] = [[SLEEVE, 0, 0], [0.02, plateOf(25).radius, 0], [0.02, -plateOf(25).radius, 0]].map((at) => project(camera, at as [number, number, number]));
      expect(end.x).toBeGreaterThanOrEqual(13);
      expect(high.y).toBeGreaterThanOrEqual(12);
      expect(low.y).toBeLessThanOrEqual(stage.height - 12);
      expect(low.y - high.y).toBeGreaterThan((stage.height - 28) * 0.8);
    }
  });
  it("puts each plate against the last, and says when it lands", () => {
    const [onLand, onWeight, onOff] = [vi.fn(), vi.fn(), vi.fn()];
    const swing = makeSwing({ onLand, onOff, onWeight });
    swing.match([25], { instant: true });
    expect(onLand).not.toHaveBeenCalled();
    swing.match([25, 10], { from: () => [0.6, -0.5, 0] });
    for (let step = 0; step < 240 && swing.step(1 / 60); step++);
    expect(onLand).toHaveBeenCalledTimes(1);
    expect(onLand.mock.calls[0][0]).toBe(10);
    expect(onWeight).toHaveBeenLastCalledWith([25, 10]);
    expect(placeOn([25], 10)).toBeGreaterThan(placeOn([], 25));
    expect(swing.step(1 / 60)).toBe(false);
  });
});
