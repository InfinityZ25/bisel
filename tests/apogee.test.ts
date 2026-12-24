import { describe, expect, it } from "vitest";

import { boardOf } from "../site/samples/apogee/board.js";
import { clock, howHigh } from "../site/samples/apogee/clock.js";
import type { Entry } from "../site/samples/apogee/day.js";
import { finer, fresh, type Fine } from "../site/samples/apogee/fine.js";
import { orbitOf, speedFor } from "../site/samples/apogee/flight.js";
import { LAST_STOP, PRESSURE, START } from "../site/samples/apogee/ground.js";
import { readKept } from "../site/samples/apogee/kept.js";
import { readLeft, type Left } from "../site/samples/apogee/left.js";
import { createMission, type Mission } from "../site/samples/apogee/mission.js";
import { next } from "../site/samples/apogee/next.js";
import { climbOf, layOut } from "../site/samples/apogee/profile.js";
import { addressOf, recordOf, tips, verdict, type Flight } from "../site/samples/apogee/report.js";
import { tend } from "../site/samples/apogee/robot.js";
import { rockets, type Rocket } from "../site/samples/apogee/rockets.js";
import { reach, reopen, told as addressed } from "../site/samples/apogee/run.js";

const [thimble, needle, anvil] = rockets;

function until(mission: Mission, done: () => boolean, act: (mission: Mission) => void = tend, most = 20000) {
  for (let spent = 0; !done(); spent += 0.5) {
    if (spent > most) throw new Error(`Still at ${mission.day.phase}, ${clock(mission.day.time)}: ${mission.day.held?.why ?? ""}`);
    // Half way round the world there's nothing to look after.
    const asleep = mission.day.phase === "coast";
    if (!asleep) act(mission);
    mission.step(asleep ? 4 : 0.5);
  }
}
const over = ({ day }: Mission) => ["orbit", "lost", "scrubbed"].includes(day.phase);
const launch = (rocket = thimble, seed = 1, cargo?: number, gentle = true) => {
  const mission = createMission(rocket, { seed, cargo, gentle });
  mission.order({ do: "start" });
  return mission;
};
const told = (mission: Mission) => mission.day.log.map(({ text }) => text).join("\n");

describe("the count", () => {
  it("says the time as the room does", () => {
    expect(clock(-START)).toBe("T−03:00");
    expect(clock(-9.2)).toBe("T−00:10");
    expect(clock(0)).toBe("T+00:00");
    expect(clock(61.9)).toBe("T+01:01");
    expect(clock(3725)).toBe("T+1:02:05");
    expect([-4, 243, 949, 8280, 42_300].map(howHigh)).toEqual(["0 m", "240 m", "950 m", "8.3 km", "42 km"]);
  });

  it("goes no further than ten seconds without being told to", () => {
    const mission = launch();
    until(mission, () => mission.day.time >= -LAST_STOP, (it) => (tend(it), it.day.poll && it.order({ do: "hold" })));
    mission.step(120);
    expect(mission.day).toMatchObject({ time: -LAST_STOP, held: { own: true } });
    expect(mission.order({ do: "resume" })).toBe(false);
  });

  it("waits by itself for a switch nobody threw, and goes on by itself when they do", () => {
    const mission = launch();
    until(mission, () => mission.day.held !== null && mission.day.time > -21, () => {});
    expect(mission.day.held).toMatchObject({ own: true, why: "Waiting for the pressure switch." });
    mission.order({ do: "pressure", on: true });
    mission.order({ do: "power", on: true });
    mission.step(1);
    expect(mission.day.held).toBeNull();
  });

  it("holds when it's told, and the tanks fill meanwhile", () => {
    const mission = launch();
    mission.step(20);
    expect(mission.order({ do: "hold" })).toBe(true);
    const { time } = mission.day;
    const [before] = mission.day.ground.ox;
    mission.step(20);
    expect(mission.day.time).toBe(time);
    expect(mission.day.ground.ox[0]).toBeGreaterThan(before);
    expect(mission.order({ do: "resume" })).toBe(true);
    mission.step(1);
    expect(mission.day.time).toBeGreaterThan(time);
  });

  it("asks each station in turn, and won't commit on a no", () => {
    const mission = launch(needle, 5);
    until(mission, () => mission.day.time > -30 && !mission.stations().some(({ says }) => says === "busy"));
    mission.day.ground.tends = mission.day.ground.wind = 40;
    const said: Entry[] = [];
    mission.hear((entry) => said.push(entry));
    expect(mission.order({ do: "poll" })).toBe(true);
    mission.step(6);
    expect(said.filter(({ what }) => what === "go" || what === "no").map(({ station, what }) => [station, what])).toEqual([["weather", "no"], ["range", "go"], ["tanks", "go"], ["engines", "go"], ["power", "go"], ["guidance", "go"]]);
    expect(mission.cleared()).toBe(false);
    expect(mission.order({ do: "overrule" })).toBe(true);
    expect(mission.cleared()).toBe(true);
    // They change their minds too: the wind drops, and so does the no.
    mission.day.ground.tends = mission.day.ground.wind = 5;
    mission.step(1);
    expect(mission.day.poll?.said.weather).toBe("go");
  });

  it("sends the count back when it's held after the commit", () => {
    const mission = launch();
    until(mission, () => mission.day.phase === "final");
    mission.step(4);
    mission.order({ do: "hold" });
    expect(mission.day).toMatchObject({ phase: "count", poll: null, time: -45, held: { own: false } });
    mission.order({ do: "resume" });
    until(mission, () => mission.day.since.ignition !== null);
    mission.step(0.5);
    mission.order({ do: "hold" });
    expect(mission.day.time).toBe(-90);
    expect(mission.day.ground.engine).toBeGreaterThan(200);
    mission.order({ do: "resume" });
    until(mission, () => over(mission));
    expect(mission.day.phase).toBe("orbit");
  });

  it("bursts a tank nobody vents", () => {
    const mission = launch();
    mission.step(60);
    mission.day.ground.vent = "stuck";
    mission.day.held = { why: "", own: false, since: 0 };
    until(mission, () => over(mission), () => {});
    expect(mission.day.cause).toBe("burst");
    expect(mission.day.ground.pressure).toBeGreaterThan(PRESSURE.bursts - 0.01);
  });

  it("has something to say on every beat of a day", () => {
    const mission = launch(needle, 4);
    const turns = new Set<string>();
    until(mission, () => mission.day.phase === "burn", (it) => {
      tend(it);
      for (let beat = 0; beat < 9; beat++) {
        it.step(0.05);
        const asked = boardOf(it.day, it.stations()).filter(({ on }) => on);
        expect(asked.length).toBeLessThan(2);
        for (const { name } of asked) turns.add(name);
        expect(next(it.day, it.stations(), it.cleared()).say).toBeTruthy();
      }
    });
    expect([...turns].slice(0, 6)).toEqual(["Weather", "Range", "Tanks", "Engines", "Power", "Guidance"]);
  });

  it("tells whoever can still stop it that somebody has changed their mind", () => {
    const mission = launch(needle, 5);
    until(mission, () => mission.day.phase === "final");
    const now = () => next(mission.day, mission.stations(), mission.cleared());
    expect(now().act).toBeUndefined();
    mission.day.ground.tends = mission.day.ground.wind = 40;
    mission.step(1);
    expect(now()).toMatchObject({ say: "Weather: no go.", tone: "bad", act: { label: "Hold the count", order: { do: "hold" } } });
    expect(boardOf(mission.day, mission.stations())[0]).toMatchObject({ name: "Weather", tone: "bad" });
    // They may trust it all the same, and it goes.
    until(mission, () => mission.day.phase === "burn", () => {});
  });

  it("closes the window on whoever waits too long", () => {
    const mission = launch();
    mission.step(10);
    mission.order({ do: "hold" });
    until(mission, () => over(mission), () => {});
    expect(mission.day.phase).toBe("scrubbed");
    expect(told(mission)).toContain("window");
  });
});

describe("the way up", () => {
  it.each(rockets.map((rocket) => [rocket.name, rocket] as const))("gets %s to orbit with what it usually carries", (_, rocket) => {
    const mission = launch(rocket, 3);
    until(mission, () => over(mission));
    expect(mission.day.phase).toBe("orbit");
    const { apogee, perigee } = orbitOf(mission.day.body);
    expect(perigee).toBeGreaterThan(370e3);
    expect(apogee).toBeLessThan(430e3);
    expect(mission.day.most.felt).toBeLessThan(5.6);
    for (const each of ["All stations are go.", "Ignition.", "Liftoff.", "First stage done", "They’ve parted.", "Second stage lit.", "Half way round the world", "In orbit"]) expect(told(mission)).toContain(each);
  });

  it("breaks up in a wind it was warned of, and gets through if it's eased", () => {
    const fly = (ease: boolean) => {
      const mission = launch(thimble, 9);
      until(mission, () => mission.day.phase === "burn");
      mission.day.ground.wind = mission.day.ground.tends = thimble.limits.wind * 1.12;
      until(mission, () => over(mission) || mission.day.phase === "climb", () => ease && mission.day.phase === "burn" && mission.order({ do: "throttle", to: mission.day.time > 25 && mission.day.time < 85 ? 0.7 : 1 }));
      return mission.day;
    };
    expect(fly(false).cause).toBe("air");
    expect(fly(true).phase).toBe("climb");
  });

  it("can be ended for as long as it's going up, and not once it's there", () => {
    const [low, high, there] = [launch(), launch(), launch()];
    until(low, () => low.day.time > 30);
    until(high, () => high.day.phase === "coast");
    until(there, () => over(there));
    for (const mission of [low, high]) {
      expect(mission.order({ do: "end" })).toBe(true);
      expect(mission.day.cause).toBe("ended");
      // Whatever its lamps said last isn't so any more.
      expect(boardOf(mission.day, mission.stations()).every(({ tone, on }) => !tone && !on)).toBe(true);
    }
    expect(there.order({ do: "end" })).toBe(false);
    expect(boardOf(there.day, there.stations()).map(({ name, tone }) => [name, tone])).toEqual(["Liftoff", "Air", "Parted", "Second", "Coast", "Orbit"].map((name) => [name, "good"]));
  });

  it("knows how fast a circle is", () => {
    const along = speedFor(400e3, 400e3);
    expect(Math.abs(along - 7660)).toBeLessThan(60);
    const { apogee, perigee } = orbitOf({ height: 400e3, up: 0, along });
    expect(apogee).toBeCloseTo(400e3, -2);
    expect(perigee).toBeCloseTo(400e3, -2);
  });

  describe("depends on whose hand is on the lever", () => {
    const seeds = [7, 14, 21, 28, 35, 42, 49, 56];
    /** How many of the days somebody gets there, by how they fly the first stage. */
    const orbits = (rocket: Rocket, cargo: number, fly: (mission: Mission) => void) =>
      seeds.filter((seed) => {
        const mission = launch(rocket, seed, cargo, false);
        until(mission, () => over(mission) || mission.day.phase === "falling", (it) => (it.day.phase === "burn" ? fly(it) : tend(it)));
        return mission.day.phase === "orbit";
      }).length;
    it.each(rockets.map((rocket) => [rocket.name, rocket] as const))("%s", (_, rocket) => {
      const [, usual, most] = rocket.cargo;
      // With the most it says it can take: yes, for whoever eases it when the needle comes up and not for longer.
      expect(orbits(rocket, most, tend)).toBeGreaterThan(6);
      expect(orbits(rocket, most, () => {})).toBeLessThan(6);
      expect(orbits(rocket, most, (it) => it.order({ do: "throttle", to: 0.85 }))).toBeLessThan(2);
      // And with the usual, holding it back all the way is no way to be careful.
      expect(orbits(rocket, usual, tend)).toBe(8);
      expect(orbits(rocket, usual, (it) => it.order({ do: "throttle", to: 0.7 }))).toBeLessThan(2);
    }, 20_000);
  });
});

describe("a day that was left", () => {
  const leave = (mission: Mission): Left => JSON.parse(JSON.stringify({ rocket: mission.day.rocket.id, cargo: mission.day.cargo, seed: mission.seed, gentle: mission.gentle, beats: mission.beats(), orders: mission.given, time: mission.day.time }));
  it("comes back as it was, and goes on the same", () => {
    const mission = launch(needle, 11, 800, false);
    for (const at of [-70, -20, 45, 300]) {
      until(mission, () => mission.day.time > at);
      const again = reopen(readLeft(JSON.stringify({ version: 1, ...leave(mission) }))!)!;
      expect(again.day.time).toBe(mission.day.time);
      expect(again.day.body).toEqual(mission.day.body);
      expect(again.day.ground).toEqual(mission.day.ground);
      if (at !== 45) continue;
      for (const each of [again, mission]) until(each, () => each.day.time > 200);
      expect(told(again)).toBe(told(mission));
      expect(again.day.trace).toEqual(mission.day.trace);
    }
  });

  it("isn't gone back to when it's over, or when it isn't one", () => {
    const mission = launch(thimble, 3);
    mission.step(20);
    const left = leave(mission);
    mission.order({ do: "scrub" });
    expect(reopen(leave(mission))).toBeNull();
    // Told to do what couldn't be done then: it isn't the same day any more.
    expect(reopen({ ...left, orders: [[0, { do: "commit" }]] })).toBeNull();
    const said = { version: 1, ...left };
    expect(readLeft(JSON.stringify(said))).toMatchObject({ rocket: "thimble", beats: left.beats });
    for (const bad of [null, 7, {}, { ...said, version: 0 }, { ...said, rocket: "teapot" }, { ...said, beats: 1e9 }, { ...said, orders: [[1, { do: "sing" }]] }, { ...said, orders: "none" }, { ...said, time: null }]) expect(readLeft(JSON.stringify(bad))).toBeNull();
    for (const text of [null, "", "{"]) expect(readLeft(text)).toBeNull();
  });
});

describe("how finely the window's drawn", () => {
  const ways = { least: 0.5, calmly: false };
  const after = (fine: Fine, late: number, seconds: number, how = ways) => {
    for (let spent = 0; spent < seconds; spent += 0.2) fine = finer(fine, late, 0.2, how);
    return fine;
  };
  it("gives way when it's too much, and no further than it may", () => {
    expect(after(fresh(), 12, 30).share).toBe(1);
    const worse = after(fresh(), 40, 4);
    expect(worse.share).toBeLessThan(1);
    expect(after(worse, 40, 60).share).toBe(0.5);
    // Without a card there's no such thing as too coarse.
    expect(after(fresh(), 400, 20).share).toBe(0.25);
    // And when nothing moves fast it draws fewer before it draws worse.
    let fine = fresh();
    while (!fine.slower) fine = finer(fine, 40, 0.2, { ...ways, calmly: true });
    expect(fine.share).toBe(1);
  });
  it("takes it back once there's room for it, and waits longer each time that was wrong", () => {
    const coarse = after(fresh(), 40, 60);
    expect(after(coarse, 12, 30)).toMatchObject({ share: 1, slower: false });
    // There's room for three quarters and not for one: it doesn't go up and down for ever.
    let [fine, turns] = [coarse, 0];
    for (let spent = 0; spent < 120; spent += 0.2) {
      const before = fine.share;
      fine = finer(fine, before > 0.75 ? 40 : 12, 0.2, ways);
      if (fine.share > before) turns += 1;
    }
    expect(fine.wait).toBeGreaterThan(20);
    expect(turns).toBeLessThan(14);
  });
});

describe("what there is to do", () => {
  it("can be followed from the first line to the last by whoever only does what it says", () => {
    const mission = launch(thimble, 3);
    const asked = new Set<string>();
    until(mission, () => over(mission), () => {
      const { say, act } = next(mission.day, mission.stations(), mission.cleared());
      asked.add(say);
      if (act?.order) mission.order(act.order);
      // It only says where the switch is: the hand is theirs.
      if (say === "Press the tanks.") mission.order({ do: "pressure", on: true });
      if (say === "Put it on its own power.") mission.order({ do: "power", on: true });
      if (say === "It’s yours.") mission.order({ do: "commit" });
      if (say.endsWith("no go.") && !act?.order) mission.order({ do: "mend", with: mission.stations().find(({ remedies }) => remedies)!.remedies![0].id });
    });
    expect(mission.day.phase).toBe("orbit");
    expect([...asked]).toEqual(expect.arrayContaining(["Press the tanks.", "Put it on its own power.", "Everyone looks ready.", "Weather?", "It’s yours.", "Liftoff.", "Second stage.", "Lit again."]));
  });
});

describe("afterwards", () => {
  const written = (mission: Mission, id = 1) => recordOf(mission.day, { id, seed: 1, gentle: true });
  it("writes down one that got there, and draws it no larger than the paper", () => {
    const mission = launch(needle, 4);
    until(mission, () => over(mission));
    const flight = written(mission);
    expect(flight).toMatchObject({ ended: "orbit", cause: null, rocket: "needle" });
    expect(flight.points.length).toBeLessThan(125);
    expect(verdict(flight).say).toContain("In orbit");
    const climb = climbOf(flight);
    const { at, height, line } = layOut(climb, 400, 250, [36, 36, 32]);
    expect(height).toBeLessThanOrEqual(250);
    expect(line).not.toContain("NaN");
    for (const point of climb) {
      const [x, y] = at(point);
      expect(x >= 35 && x <= 365 && y >= 35 && y <= height, `${x}, ${y}`).toBe(true);
    }
  });

  it("says why one was lost, and what to do about it", () => {
    const mission = launch(anvil, 9);
    until(mission, () => mission.day.time > 40);
    mission.order({ do: "end" });
    const flight = written(mission);
    expect(verdict(flight)).toMatchObject({ tone: "bad", why: expect.stringContaining("ended it yourself") });
    expect(tips(flight).length).toBeGreaterThan(0);
    expect(tips(flight).length).toBeLessThanOrEqual(3);
    expect(flight.marks.map(({ name }) => name)).toEqual(expect.arrayContaining(["Liftoff", "Lost"]));
  });

  it("doesn't say the same twice running", () => {
    const book: Flight[] = [];
    for (let id = 1; id <= 12; id++) {
      const mission = launch(rockets[id % 3], 7 * id, undefined, false);
      until(mission, () => over(mission) || mission.day.time > 50, tend);
      if (id % 4 !== 1) until(mission, () => over(mission));
      else mission.order({ do: "end" });
      book.unshift(written(mission, id));
    }
    for (let index = 0; index < book.length - 1; index++) {
      const [now, before] = [tips(book[index], book), tips(book[index + 1], book)];
      expect(now.length).toBeGreaterThan(0);
      expect(now.filter((tip) => before.includes(tip))).toEqual([]);
    }
  });

  it("can be sent to somebody, who finds the same day and how it went", () => {
    const mission = launch(needle, 4, 700);
    until(mission, () => over(mission));
    const flight = { ...written(mission), seed: 4 };
    const sent = addressed(addressOf(flight))!;
    expect(sent).toMatchObject({ rocket: needle, seed: 4, cargo: 700, gentle: true, at: undefined, theirs: { ended: "orbit", much: Math.round(flight.left) } });
    const other = createMission(sent.rocket, sent);
    expect(next(other.day, other.stations(), false, { theirs: sent.theirs }).why).toContain("They got to orbit with");
    until(other, () => over(other), (it) => (it.order({ do: "start" }), tend(it)));
    expect(next(other.day, other.stations(), false, { theirs: sent.theirs }).why).toMatch(/^\d+ % left, and they had \d+\.$/);
    expect(addressed(addressOf({ ...flight, ended: "lost", time: 48.6, gentle: false }))).toMatchObject({ gentle: false, theirs: { ended: "lost", much: 49 } });
    expect(addressed("#seed=1&theirs=eaten:4")!.theirs).toBeUndefined();
  });

  it("gets back what it kept, and leaves out what it doesn't know", () => {
    const scrubbed = launch(thimble, 2);
    scrubbed.order({ do: "scrub" });
    const flight = written(scrubbed);
    const kept = { version: 2, flights: [flight], count: 7, rocket: "anvil", cargo: { anvil: 1e9, needle: "a lot" }, best: { anvil: 1200, teapot: 5 }, pace: 16, aloft: 4 };
    const read = readKept(JSON.stringify(kept));
    expect(read).toMatchObject({ flights: [flight], count: 7, rocket: "anvil", pace: 16, aloft: 4, cargo: { anvil: anvil.cargo[2] }, best: { anvil: 1200 } });
    expect(read.cargo.needle).toBeUndefined();
    const bad = [null, 7, {}, { ...flight, rocket: "teapot" }, { ...flight, points: [[1, 2]] }, { ...flight, marks: [null] }, { ...flight, ended: "orbit", orbit: null }, { ...flight, ended: "lost", cause: "toString" }];
    expect(readKept(JSON.stringify({ ...kept, flights: [...bad, flight], pace: 3, rocket: 12, count: "many" }))).toMatchObject({ flights: [flight], pace: 4, rocket: "thimble", count: 1 });
    for (const text of [null, "", "{", "null", "[]", "12", '{"version":3}', '{"version":1,"flights":[]}', '{"version":2,"flights":{},"cargo":null}']) expect(readKept(text)).toMatchObject({ flights: [], count: 0, rocket: "thimble", pace: 4 });
  });

  it("goes where the address says, and no further than there is", () => {
    for (const none of ["", "#hangar", "#flight-3"]) expect(addressed(none)).toBeNull();
    expect(addressed("#seed=5&rocket=needle&cargo=300&at=-12&hurry")).toMatchObject({ rocket: needle, seed: 5, cargo: 300, at: -12, hurry: true, gentle: false });
    expect(addressed("#seed=x&rocket=teapot&at=x")).toMatchObject({ rocket: thimble, seed: 1, at: undefined, hurry: false });
    const { rocket, at, ...how } = addressed("#ascent")!;
    const mission = createMission(rocket, how);
    reach(mission, at!);
    expect(mission.day.phase).toBe("burn");
    expect(mission.day.time).toBeCloseTo(at!, 1);
  });
});
