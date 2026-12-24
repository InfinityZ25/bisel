import { describe, expect, test } from "vitest";

import { comfort, fresh, openStill, readCar, whyNot, writeCar } from "../site/samples/volta/model/car.js";
import { chargeOn, minutesTo, plugIn, spell, takes } from "../site/samples/volta/model/charge.js";
import { BATTERY, changeLane, leftAfter, minutesBetween, napFrom, nextThing, rangeOf, startDrive, step, type Drive, type Mode } from "../site/samples/volta/model/drive.js";
import { measure, roundly } from "../site/samples/volta/model/readings.js";
import { along, bayAt, layRoad, roadOf, socketAt, STEP } from "../site/samples/volta/model/road.js";
import { routes } from "../site/samples/volta/model/routes.js";
import { getCar, setCar } from "../site/samples/volta/garage.js";
import { barOf, levelsAt, secondsOf, tracks } from "../site/samples/volta/music/score.js";
import { fit } from "../site/samples/volta/panels/lay.js";
import { follow } from "../site/samples/volta/scene/view.js";
import { world } from "../site/samples/volta/world.js";

const run = (drive: Drive, id: string, seconds: number, mode: Mode = "tour", each?: (drive: Drive) => void) => {
  const road = roadOf(id);
  for (let at = 0; at < seconds; at += 1 / 30) {
    step(drive, road, mode, 1 / 30);
    each?.(drive);
  }
  return drive;
};

describe("the road", () => {
  test("is as long as its legs, and the same every time", () => {
    for (const route of routes) {
      const road = layRoad(route);
      expect(road.long / 1000).toBeCloseTo(route.legs.reduce((sum, { long }) => sum + long, 0), 1);
      expect(layRoad(route).x.at(-1)).toBe(road.x.at(-1));
      expect(road.x.every(Number.isFinite) && road.y.every(Number.isFinite)).toBe(true);
    }
  });
  test("turns at a junction by about as much as the junction says", () => {
    const road = roadOf("pell");
    const [first, second] = road.junctions;
    const turned = (at: number) => ((along(road.heading, at + 60) - along(road.heading, at - 60)) * 180) / Math.PI;
    expect(first.way).toBe("right");
    expect(turned(first.at)).toBeGreaterThan(68);
    expect(turned(first.at)).toBeLessThan(96);
    expect(second.way).toBe("bear left");
    expect(turned(second.at)).toBeLessThan(-22);
  });
  test("can always be slowed down for in time", () => {
    for (const { id } of routes) {
      const { pace } = roadOf(id);
      for (let point = 1; point < pace.length; point++) expect((pace[point - 1] ** 2 - pace[point] ** 2) / (2 * STEP)).toBeLessThan(1.2);
    }
  });
});

describe("driving", () => {
  test("by itself it gets there, inside the limit, and stops on the spot", () => {
    for (const { id } of routes) {
      const road = roadOf(id);
      const drive = startDrive(road, { energy: BATTERY });
      drive.auto = true;
      let worst = 0;
      let sideways = 0;
      let seconds = 0;
      while (!drive.said.includes("arrived") && seconds < 4000) {
        step(drive, road, "tour", 1 / 30);
        seconds += 1 / 30;
        const limit = road.legs.find(({ to }) => drive.at < to)?.leg.limit ?? 50;
        worst = Math.max(worst, drive.speed * 3.6 - limit);
        sideways = Math.max(sideways, Math.abs(drive.lean));
      }
      expect(drive.at).toBeGreaterThan(road.long - 3);
      expect(worst).toBeLessThan(4);
      expect(sideways).toBeLessThan(3.6);
      expect(seconds / 60).toBeLessThan(minutesBetween(road, 0, road.long) * 1.6);
    }
  });
  test("it never drives into whoever is in front, whatever the foot does", () => {
    const drive = startDrive(roadOf("pell"), { energy: BATTERY });
    drive.pedal = 1;
    let nearest = Infinity;
    run(drive, "pell", 420, "storm", ({ gap }) => (nearest = Math.min(nearest, gap ?? Infinity)));
    expect(nearest).toBeGreaterThan(0);
    expect(nearest).toBeLessThan(60);
  });
  test("there's room to put a foot down, and it's said when somebody's in the way of it", () => {
    for (const { id } of routes) {
      const drive = startDrive(roadOf(id), { energy: 40 });
      expect(Math.min(...drive.others.filter(({ way }) => way > 0).map(({ at }) => at))).toBeGreaterThanOrEqual(450);
    }
    // Held to the floor it comes up behind someone, says so, and is let by.
    const drive = startDrive(roadOf("pell"), { energy: 40 });
    drive.pedal = 1;
    const heard = new Map<string, number>();
    let held = 0;
    run(drive, "pell", 40, "tour", ({ said, seconds }) => {
      held = Math.max(held, drive.held);
      for (const each of said.splice(0)) if (!heard.has(each)) heard.set(each, seconds);
    });
    expect(held).toBeGreaterThan(1);
    expect(heard.get("close")).toBeGreaterThan(5);
    expect(heard.get("aside")).toBeGreaterThan(heard.get("close")!);
    expect(heard.get("aside")! - heard.get("close")!).toBeLessThan(6);
  });
  test("one stop doesn't find it another fifty kilometres", () => {
    const road = roadOf("pell");
    const drive = startDrive(road, { energy: 38, at: 9800, stop: road.charger.metres });
    Object.assign(drive, { auto: true, speed: 28 });
    run(drive, "pell", 6);
    const before = rangeOf(drive);
    run(drive, "pell", 90);
    expect(drive.speed).toBe(0);
    expect(Math.abs(rangeOf(drive) - before)).toBeLessThan(14);
  });
  test("the charger has a lane of its own, and it stands in it", () => {
    const road = roadOf("pell");
    const { metres } = road.charger;
    const drive = startDrive(road, { energy: 38, at: metres - 400, stop: metres });
    Object.assign(drive, { auto: true, speed: 24 });
    const before = drive.side;
    run(drive, "pell", 80);
    expect(drive.speed).toBe(0);
    expect(bayAt(road, drive.at)).toBe(1);
    expect(drive.side - before).toBeGreaterThan(4);
    expect(socketAt(road, drive.at)?.name).toBe("Tamsin Cross");
    // And out of it again.
    drive.stop = road.long;
    run(drive, "pell", 25);
    expect(drive.side).toBeCloseTo(before, 0);
  });
  test("anyone may nod off with a way to go, and is woken before there's something to do", () => {
    const road = roadOf("pell");
    const at = (metres: number, stop = road.charger.metres) => napFrom(startDrive(road, { energy: 38, at: metres, stop }), road);
    expect(at(2200)).toBe(5500 - 420);
    // Past the junction it's the charger, however far off the next junction is.
    expect(at(7600)).toBe(road.charger.metres - 420);
    expect(at(road.charger.metres - 1000)).toBeNull();
  });
  test("asleep, the road stays under the figure", () => {
    const road = roadOf("pell");
    const drive = startDrive(road, { energy: 38, at: 2200 });
    Object.assign(drive, { auto: true, speed: 22 });
    const still = (value: number) => ({ at: value, speed: 0 });
    const pose = { yaw: still(along(road.heading, 2200)), z: still(along(road.z, 2200)) };
    const [up, behind] = [3, 7.6];
    const foot = () => (up + pose.z.at - along(road.z, drive.at)) / behind;
    let worst = 0;
    for (let frame = 0; frame < 300; frame++) {
      for (let part = 0; part < 26; part++) step(drive, road, "tour", 1 / 60);
      follow(pose, road, drive, 1 / 60, true);
      worst = Math.max(worst, Math.abs(foot() - up / behind));
      expect(Math.abs(pose.yaw.at - along(road.heading, drive.at))).toBeLessThan(0.02);
    }
    // As shares of the glass, which is about as high as it's far across a metre.
    expect(worst).toBeLessThan(0.05);
  });
  test("a foot on the pedal takes power, and one lifted gives some back", () => {
    const drive = startDrive(roadOf("pell"), { energy: 30 });
    drive.others = [];
    drive.pedal = 0.8;
    run(drive, "pell", 6);
    expect(drive.speed * 3.6).toBeGreaterThan(45);
    expect(drive.power).toBeGreaterThan(30);
    drive.pedal = 0;
    run(drive, "pell", 1.5);
    expect(drive.power).toBeLessThan(-5);
    expect(drive.back).toBeGreaterThan(0);
  });
  test("Storm pulls harder than Glide, and costs range", () => {
    const [soft, hard] = (["glide", "storm"] as const).map((mode) => {
      const drive = startDrive(roadOf("pell"), { at: 6000, energy: 8, mode });
      drive.others = [];
      drive.pedal = 1;
      return run(drive, "pell", 8, mode);
    });
    expect(hard.speed).toBeGreaterThan(soft.speed * 1.5);
    expect(rangeOf(hard)).toBeLessThan(rangeOf(soft));
  });
  test("a lane is only changed where there is another", () => {
    const road = roadOf("pell");
    expect(changeLane(startDrive(road, { at: 2000 }), road, 1)).toBe("none");
    const wide = startDrive(road, { at: 9000 });
    wide.others = [];
    expect(wide.lane).toBe(1);
    expect(changeLane(wide, road, 1)).toBe("none");
    expect(changeLane(wide, road, -1)).toBe("done");
  });
  test("empty, it rolls to a stop and says so", () => {
    const drive = startDrive(roadOf("pell"), { at: 7000, energy: 0.02 });
    drive.auto = true;
    drive.speed = 12;
    run(drive, "pell", 60);
    expect(drive.speed).toBe(0);
    expect(drive.said).toContain("flat");
    expect(rangeOf(drive)).toBe(0);
  });
  test("knows what's next, and what will be left", () => {
    const road = roadOf("pell");
    const drive = startDrive(road, { at: 400, energy: 8 });
    expect(nextThing(drive, road)).toMatchObject({ what: "turn", way: "right", onto: "Orrin Road", metres: 500 });
    drive.stop = 700;
    expect(nextThing(drive, road)).toEqual({ what: "stop", metres: 300 });
    expect(leftAfter(drive, road.long)).toBeLessThan(0.06);
  });
});

describe("charging", () => {
  test("goes slower the fuller it is, and stops where it's told", () => {
    expect(takes(0.2)).toBeGreaterThan(takes(0.7));
    expect(takes(0.7)).toBeGreaterThan(takes(0.97));
    let session = plugIn(6);
    session = chargeOn(session, 240, 0.39, 0.8, 60 * 90);
    expect(session.energy).toBeCloseTo(BATTERY * 0.8, 1);
    expect(session.power).toBe(0);
    expect(session.cost).toBeCloseTo(session.added * 0.39, 5);
    expect(session.seconds / 60).toBeCloseTo(minutesTo(6, 240, 0.8), -1);
  });
  test("a wall is a wall, and the end of the road isn't the charger on the way", () => {
    const [pell, round] = [roadOf("pell"), roadOf("nowhere")];
    expect(socketAt(pell, 0)).toMatchObject({ name: "Your own wall", power: 7, price: 0.18 });
    expect(socketAt(pell, pell.long)?.name).toBe("Pell Harbour");
    expect(socketAt(round, round.long)?.name).toBe("Your own wall");
    expect(socketAt(pell, 3000)).toBeNull();
    expect([spell(40), spell(320), spell(245)]).toEqual(["40 min", "5 h 20", "4 h 05"]);
  });
  test("a small charger takes its time", () => expect(minutesTo(10, 11, 0.8)).toBeGreaterThan(minutesTo(10, 240, 0.8) * 5));
});

describe("what the car remembers", () => {
  test("comes back as it was", () => {
    const car = { ...fresh, route: routes[1].id, at: 1234, mode: "storm" as const, open: ["boot" as const], seats: [3, 0] as [number, number], light: { hue: 200, strength: 0.4, dances: false } };
    expect(readCar(writeCar(car))).toMatchObject(car);
  });
  test("is read with suspicion: rubbish comes from the works, and the rest of it stays", () => {
    for (const text of [null, "", "{", "null", "[]", "7", '{"version":99,"at":5}']) expect(readCar(text)).toEqual(fresh);
    const car = readCar(JSON.stringify({ version: 1, route: "atlantis", at: 1e12, energy: -4, mode: "warp", seats: [9, "hot"], open: ["wings", "boot"], air: { aims: [{ x: 4 }], degrees: [99, null] }, light: { hue: "loud" }, limit: 0, track: 77, lamps: false }));
    expect(car).toMatchObject({ route: routes[0].id, energy: 0, mode: "tour", seats: [3, 0], open: ["boot"], limit: 0.5, track: 5, lamps: false });
    expect(car.at).toBeCloseTo(roadOf(routes[0].id).long, -2);
    expect(car.air.degrees).toEqual([28, 21]);
    expect(car.air.aims).toEqual([{ x: 1, y: 0.62 }, fresh.air.aims[1]]);
    expect(car.light.hue).toBe(null);
  });
  test("a door stays shut on the road and when it's locked, and says so", () => {
    expect(whyNot(fresh, "boot", false)).toBe(null);
    expect(whyNot(fresh, "boot", true)).toMatch(/moving/);
    expect(whyNot({ ...fresh, locked: true }, "boot", false)).toMatch(/locked/);
    expect(openStill([])).toBe(null);
    expect(openStill(["boot"])).toBe("The boot is open.");
    expect(openStill(["frontLeft", "boot"])).toBe("The front left door and boot are open.");
  });
  test("warmth costs something, and more the colder it is outside", () => {
    expect(comfort(fresh, 0)).toBeGreaterThan(comfort(fresh, 20));
    expect(comfort({ ...fresh, air: { ...fresh.air, on: false }, seats: [0, 0] }, -10)).toBeLessThan(0.5);
  });
});

describe("what's written on the glass", () => {
  const read = (at: number, change: Partial<Drive> = {}) => {
    const road = roadOf("pell");
    const drive = Object.assign(startDrive(road, { at, energy: 40 }), change);
    return measure({ car: fresh, drive, road, session: null, clock: 0, napping: false });
  };
  test("is rounded the way it would be said", () => {
    expect([12, 47, 143, 460, 1234, 12345].map(roundly)).toEqual([0, 50, 140, 450, 1200, 12000]);
  });
  test("knows the lane beside it, and only where there is one", () => {
    expect(read(500, { speed: 12 }).beside).toBe(null);
    expect(read(9000, { speed: 25, lane: 1 }).beside).toBe("left");
    expect(read(9000, { speed: 25, lane: 0 }).beside).toBe("right");
    expect(read(9000, { speed: 25, lane: 0, auto: true }).beside).toBe(null);
  });
  test("says where it stands", () => {
    expect(read(0).parked).toBe("road");
    expect(read(roadOf("pell").charger.metres).parked).toBe("charger");
    expect(read(roadOf("pell").long).parked).toBe("end");
  });
});

describe("the stop on the way", () => {
  const { metres } = roadOf("pell").charger;
  test("isn't forgotten because someone turns a knob with the charger in sight", () => {
    setCar({ route: "pell", stops: true });
    world.open({ at: metres - 30, speed: 25, auto: true });
    expect(world.drive.stop).toBe(metres);
    setCar({ air: { ...getCar().air, much: 0.9 } });
    setCar({ at: world.drive.at });
    expect(world.drive.stop).toBe(metres);
  });
  test("goes when it isn't wanted, and comes back while there's still room to brake", () => {
    setCar({ stops: true });
    world.open({ at: metres - 900, speed: 80, auto: true });
    setCar({ stops: false });
    expect(world.drive.stop).toBe(world.road.long);
    setCar({ stops: true });
    expect(world.drive.stop).toBe(metres);
    world.open({ at: metres + 200, speed: 80, auto: true });
    setCar({ stops: false });
    setCar({ stops: true });
    expect(world.drive.stop).toBe(world.road.long);
  });
});

describe("the map", () => {
  test("writes its names whole, and not over the road", () => {
    for (const { id, name } of routes) {
      const road = roadOf(id);
      for (const box of [[320, 280], [416, 464], [288, 232], [288, 296], [728, 176], [360, 184]] as const) {
        const { line, names } = fit(road, box);
        const points = line.slice(1).split("L").map((point) => point.split(" ").map(Number));
        for (const [index, { x, y, textAnchor }] of names.entries()) {
          const long = (index ? name : road.charger.name).length * 7;
          const from = textAnchor === "start" ? x : textAnchor === "end" ? x - long : x - long / 2;
          expect([from >= 0, from + long <= box[0], y >= 12, y <= box[1] - 4]).toEqual([true, true, true, true]);
          expect(points.filter(([px, py]) => px > from && px < from + long && py > y - 10 && py < y + 2)).toEqual([]);
        }
      }
    }
  });
});

describe("the records", () => {
  test("are the same every time, in time, and never louder than they can be", () => {
    for (const track of tracks) {
      expect(barOf(track, 9)).toEqual(barOf(track, 9));
      expect(secondsOf(track)).toBeGreaterThan(60);
      const heard = Array.from({ length: 200 }, (_, index) => levelsAt(track, index * 0.31));
      expect(heard.every(({ low, mid, high }) => [low, mid, high].every((level) => level >= 0 && level <= 1))).toBe(true);
      expect(Math.max(...heard.map(({ mid }) => mid)) - Math.min(...heard.map(({ mid }) => mid))).toBeGreaterThan(0.15);
    }
  });
});
