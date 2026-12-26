import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { games } from "../site/samples/consola/games.js";
import { drop, isRight, pass, raise, REACH, scoreOf, speedAt } from "../site/samples/consola/overhang.js";
import { friends, players, saidAt, voiceAt, whoIsAt } from "../site/samples/consola/people.js";
import { begin, canBuy, change, isComing, isOwned, recall, secondsLeft, type Save } from "../site/samples/consola/save.js";
import { letGo, lightAt, notchAt, placeAt, sizesFor, standing } from "../site/samples/consola/shelf.js";
import { ROOMS, rarityOf, trophies, wares } from "../site/samples/consola/things.js";
import { leaning, pace, towards, type Box } from "../site/parts/pad/way.js";
import { left, noteOf, pop, roll } from "../site/samples/consola/wrap.js";
import { samples } from "../site/samples.js";
import { contrast, oklchToHex } from "../src/lib/color.js";

const box = (x: number, y: number, width = 100, height = 60): Box => ({ x, y, width, height });
const seated = (): Save => change(begin(), { type: "sit", who: "vera" });

describe("where the light goes", () => {
  const grid = [box(0, 0), box(120, 0), box(240, 0), box(0, 80), box(120, 80), box(240, 80)];
  it("goes to what lies straight ahead", () => {
    expect(towards(grid[0], "right", grid)).toBe(1);
    expect(towards(grid[4], "up", grid)).toBe(1);
    expect(towards(grid[2], "down", grid)).toBe(5);
  });
  it("says so when there's nothing that way", () => {
    expect(towards(grid[2], "right", grid)).toBe(-1);
    expect(towards(grid[0], "up", grid)).toBe(-1);
  });
  it("comes back from below to the wide thing it went down from", () => {
    const wide = box(0, 0, 340, 200);
    const keys = [box(0, 240), box(120, 240), box(240, 240)];
    expect(towards(wide, "down", keys)).toBe(1);
    expect(towards(keys[2], "up", [wide])).toBe(0);
  });
  it("prefers what's ahead to what's nearer and aside", () => {
    expect(towards(box(0, 0), "right", [box(110, 90), box(300, 0)])).toBe(1);
  });
  it("doesn't go to the top of the page from the end of a row", () => {
    expect(towards(box(700, 600), "right", [box(1100, 20)])).toBe(-1);
    expect(towards(box(700, 600), "up", [box(1100, 20)])).toBe(0);
  });
  it("waits after the first step, then gets quicker, to where the eye can still count", () => {
    expect(pace(1)).toBeGreaterThan(pace(2) * 2);
    expect(pace(5)).toBeLessThan(pace(3));
    expect(pace(100)).toBeGreaterThanOrEqual(70);
  });
  it("doesn't hear a stick that's nearly still, and lets go of one later than it takes it", () => {
    expect(leaning(0.2, 0.1, null)).toBeNull();
    expect(leaning(0.8, 0.1, null)).toBe("right");
    expect(leaning(0.45, 0, "right")).toBe("right");
    expect(leaning(0.45, 0, null)).toBeNull();
    // Into a corner it keeps going the way it went.
    expect(leaning(0.7, 0.75, "right")).toBe("right");
    expect(leaning(0.7, 0.75, "down")).toBe("down");
  });
});

describe("the shelf", () => {
  it("holds every sample there is, and the machine's own six", () => {
    expect(games).toHaveLength(samples.length - 1 + 6);
    expect(games.some(({ slug }) => slug === "consola")).toBe(false);
    expect(new Set(games.map(({ slug }) => slug)).size).toBe(games.length);
  });
  it("has a colour for each of them that white can be read on, by day and by night", () => {
    // The two lightnesses of --own in cart.css. A sample that comes along with a colour of its own has to do as well.
    const css = readFileSync("site/samples/consola/cart.css", "utf8");
    const [, day, night] = /--own: light-dark\(oklch\((\S+) .*?oklch\((\S+) /.exec(css)!;
    for (const { slug, look: { hue = 241, chroma = 0.11 } } of games) for (const light of [day, night]) expect(contrast(oklchToHex(Number(light), chroma, hue), "#ffffff"), `${slug} at ${light}`).toBeGreaterThanOrEqual(4.5);
  });
  it.each([[1280, 756], [1920, 1036], [1024, 596], [1280, 596]])("fits all of them side by side at %i by %i", (width, height) => {
    const sizes = sizesFor(width, height, games.length);
    expect(sizes.kind).toBe("wide");
    const last = games.length - 1;
    for (const place of [0, last / 2, last]) {
      const light = lightAt(place, games.length, width, sizes);
      expect(light + standing(-place, sizes).x - sizes.depth / 2).toBeGreaterThan(0);
      expect(light + standing(last - place, sizes).x + sizes.depth / 2).toBeLessThan(width);
    }
    expect(sizes.foot - sizes.height).toBeGreaterThan(40);
  });
  it("is another machine on a phone, and another lying down", () => {
    expect(sizesFor(390, 800, 17).kind).toBe("tall");
    expect(sizesFor(844, 346, 17).kind).toBe("low");
  });
  it("leaves the bar to the bar on a phone that's lying down with its tabs out", () => {
    // 248 is what Safari leaves on an iPhone. Whoever looks over a cartridge needs some of that as well.
    for (const height of [248, 287, 346, 400]) {
      const { foot, height: tall, face } = sizesFor(874, height, 17);
      expect(foot - tall).toBeGreaterThan(56);
      expect(face).toBeGreaterThanOrEqual(50);
    }
  });
  it("turns the chosen one to you and the rest to it", () => {
    const sizes = sizesFor(1280, 756, 17);
    expect(standing(0, sizes)).toMatchObject({ x: 0, turn: 0, near: 1 });
    expect(standing(3, sizes).turn).toBeLessThan(-60);
    expect(standing(-3, sizes).turn).toBeGreaterThan(60);
    // Nobody stands in anybody's place.
    const places = Array.from({ length: 12 }, (_, index) => standing(index, sizes).x);
    places.slice(1).forEach((x, index) => expect(x - places[index]).toBeGreaterThan(sizes.depth * 0.9));
  });
  it("has a notch for each of them, and finds each by its notch", () => {
    for (const [width, height] of [[1280, 756], [390, 800], [320, 524], [844, 346]]) {
      const sizes = sizesFor(width, height, 16);
      const all = Array.from({ length: 16 }, (_, place) => notchAt(place, 16, width, sizes));
      all.forEach((x, place) => expect(placeAt(x, 16, width, sizes)).toBeCloseTo(place));
      expect(all[0]).toBeGreaterThan(16);
      expect(all[15]).toBeLessThan(width - 16);
      expect(placeAt(-50, 16, width, sizes)).toBe(0);
      expect(placeAt(width + 50, 16, width, sizes)).toBe(15);
    }
    expect(placeAt(80, 1, 390, sizesFor(390, 800, 1))).toBe(0);
  });
  it("goes on when it's thrown, and never past its ends", () => {
    expect(letGo(3.2, 0.1, 10)).toBe(3);
    expect(letGo(3.2, 14, 10)).toBeGreaterThan(5);
    expect(letGo(8.8, 60, 10)).toBe(9);
    expect(letGo(0.4, -60, 10)).toBe(0);
  });
});

describe("what it remembers", () => {
  it("starts from nothing, and from rubbish", () => {
    for (const rubbish of [null, "", "{", "7", "[]", '{"version":9}', '{"version":1,"players":{"vera":{"notches":"lots","won":[1],"tower":"x","played":{"home":null}}},"jobs":[{"id":4},null]}']) {
      const save = recall(rubbish);
      expect(save.players.vera.notches).toBe(120);
      expect(save.players.nan.high).toBe(31);
      expect(save.jobs.every((job) => typeof job.name === "string")).toBe(true);
    }
  });
  it("comes back as it was left", () => {
    let save = change(seated(), { type: "insert", slug: "home", now: 5 });
    save = change(save, { type: "win", trophy: "clicks", now: 6 });
    save = change(save, { type: "score", score: 4, tower: [[0, 1], [0.1, 0.9]] });
    save = change(save, { type: "song", song: "plectrum/kettle", score: 7200 });
    save = change(save, { type: "level", level: "hard" });
    expect(save.players.vera.level).toBe("hard");
    expect(recall(JSON.stringify(save))).toEqual(save);
    // From before there was a choice, it's as it was then: four strings.
    expect(recall('{"version":1,"players":{"vera":{}}}').players.vera.level).toBe("medium");
  });
  it("keeps the best of each song, and nothing that isn't a score", () => {
    let save = change(seated(), { type: "song", song: "plectrum/kettle", score: 7200 });
    save = change(save, { type: "song", song: "plectrum/kettle", score: 900 });
    save = change(save, { type: "song", song: "spinet/crumbs/heart", score: 6 });
    expect(save.players.vera.songs).toEqual({ "plectrum/kettle": 7200, "spinet/crumbs/heart": 6 });
    const rubbish = recall('{"version":1,"players":{"vera":{"songs":{"plectrum/kettle":"lots","plectrum/lift":12}},"nan":{"songs":7}}}');
    expect(rubbish.players.vera.songs).toEqual({ "plectrum/lift": 12 });
    // Somebody who has never been here since they came along still has what there is to beat.
    expect(rubbish.players.nan.songs["plectrum/lift"]).toBeGreaterThan(0);
  });
  it("sells what can be paid for, once, and only has it when it has come down", () => {
    let save = seated();
    expect(canBuy(save, "room-stars")).toBe(true);
    save = change(save, { type: "buy", ware: "room-stars" });
    expect(save.players.vera.notches).toBe(60);
    expect(isComing(save, "room-stars")).toBe(true);
    expect(isOwned(save, "room-stars")).toBe(false);
    expect(change(save, { type: "buy", ware: "room-stars" })).toBe(save);
    save = change(save, { type: "fetch", seconds: secondsLeft(save) + 1 });
    expect(save.jobs).toHaveLength(0);
    expect(isOwned(save, "room-stars")).toBe(true);
    // Whoever sits down next hasn't bought anything.
    expect(isOwned(change(save, { type: "sit", who: "teo" }), "room-stars")).toBe(false);
  });
  it("gives the notches back for what's called off, to whoever paid", () => {
    let save = change(seated(), { type: "buy", ware: "room-stars" });
    save = change(change(save, { type: "sit", who: "teo" }), { type: "cancel", job: "room-stars" });
    expect(save.players.vera.notches).toBe(120);
    expect(save.players.teo.notches).toBe(5);
  });
  it("fetches the first in the queue first, and nothing while it's paused", () => {
    const save = change(change(seated(), { type: "buy", ware: "room-stars" }), { type: "order", jobs: [{ id: "room-stars" }, { id: "update" }] as Save["jobs"] });
    const next = change(save, { type: "fetch", seconds: 1 });
    expect(next.jobs[0].done).toBeGreaterThan(0);
    expect(next.jobs[1].done).toBe(0);
    const paused = change(save, { type: "pause", paused: true });
    expect(change(paused, { type: "fetch", seconds: 9 })).toBe(paused);
  });
  it("gives a trophy once, and what it's worth", () => {
    const save = change(seated(), { type: "win", trophy: "nobody", now: 1 });
    expect(save.players.vera.notches).toBe(220);
    expect(change(save, { type: "win", trophy: "nobody", now: 2 })).toBe(save);
    expect(change(begin(), { type: "win", trophy: "nobody", now: 2 }).players).toEqual(begin().players);
  });
  it("only keeps a better score", () => {
    const save = change(seated(), { type: "score", score: 9, tower: [[0, 1]] });
    expect(change(save, { type: "score", score: 3, tower: [[1, 1]] }).players.vera).toMatchObject({ high: 9, tower: [[0, 1]] });
  });
});

describe("Overhang", () => {
  const at = (x: number) => ({ ...raise(), moving: { x, width: 1, way: 1 as const } });
  it("keeps what lies on the one below and cuts off the rest", () => {
    const { tower, how, lost } = drop(at(0.3));
    expect(how).toBe("cut");
    expect(lost).toBeCloseTo(0.3);
    expect(tower.slabs[1].width).toBeCloseTo(0.7);
    expect(tower.slabs[1].x).toBeCloseTo(0.15);
    expect(tower.offcuts[0]).toMatchObject({ side: 1 });
    expect(tower.offcuts[0].x).toBeCloseTo(0.65);
  });
  it("forgives a hair, and rewards several", () => {
    let tower = drop({ ...drop(at(0.3)).tower }).tower;
    tower = drop(at(0.3)).tower;
    for (let count = 0; count < 4; count++) tower = drop({ ...tower, moving: { ...tower.moving, x: tower.slabs[tower.slabs.length - 1].x + 0.02 } }).tower;
    expect(tower.straight).toBe(4);
    expect(tower.slabs[tower.slabs.length - 1].width).toBeGreaterThan(0.75);
  });
  it("ends when there's nothing under it", () => {
    const { tower, how } = drop(at(-1.1));
    expect(how).toBe("missed");
    expect(tower.over).toBe(true);
    expect(scoreOf(tower)).toBe(0);
    expect(drop(tower).tower).toBe(tower);
  });
  it("goes from one side to the other, never further, and quicker the higher it is", () => {
    let tower = raise();
    for (let step = 0; step < 900; step++) {
      tower = pass(tower, 1 / 60);
      expect(Math.abs(tower.moving.x)).toBeLessThanOrEqual(REACH + 1e-9);
    }
    expect(speedAt(20)).toBeGreaterThan(speedAt(1));
    expect(speedAt(500)).toBe(speedAt(400));
  });
});

describe("Overhang with nobody there", () => {
  it("is played well, and not perfectly", () => {
    let tower = raise();
    for (let step = 0; step < 60 * 30 && !tower.over; step++) {
      tower = pass(tower, 1 / 60);
      if (isRight(tower)) tower = drop(tower).tower;
    }
    expect(tower.over).toBe(false);
    expect(scoreOf(tower)).toBeGreaterThan(12);
    expect(tower.slabs.some(({ width }) => width < 1)).toBe(true);
    expect(tower.slabs[tower.slabs.length - 1].width).toBeGreaterThan(0.4);
  });
});

describe("Wrap", () => {
  it("pops each once, and knows when there are none", () => {
    let sheet = roll(3, 2);
    expect(left(sheet)).toBe(6);
    const once = pop(sheet, 4);
    expect(pop(once, 4)).toBe(once);
    expect(pop(once, 99)).toBe(once);
    for (let index = 0; index < 6; index++) sheet = pop(sheet, index);
    expect(left(sheet)).toBe(0);
  });
  it("is higher to the right and further up", () => {
    const sheet = roll(8, 6);
    expect(noteOf(sheet, 7)).toBeGreaterThan(noteOf(sheet, 0));
    expect(noteOf(sheet, 0)).toBeGreaterThan(noteOf(sheet, 40));
  });
});

describe("the company", () => {
  it("lets one talk at a time, and only whoever is there", () => {
    const among = ["olu", "bea"];
    for (let seconds = 0; seconds < 60; seconds += 0.25) {
      const said = saidAt(seconds, among);
      if (said) expect(among).toContain(said.who);
      for (const who of among) {
        const voice = voiceAt(seconds, who, among);
        expect(voice).toBeGreaterThanOrEqual(0);
        expect(voice).toBeLessThanOrEqual(1);
        if (said && said.who !== who) expect(voice).toBeLessThan(0.15);
      }
    }
    expect(saidAt(3, [])).toBeNull();
  });
  it("only sends them to cartridges that exist", () => {
    expect(whoIsAt("home")?.id).toBe("pilar");
    expect(whoIsAt("wrap")).toBeUndefined();
    for (const { plays } of friends) if (plays) expect(games.map(({ slug }) => slug)).toContain(plays);
  });
  it("gives each player a wall there is, and makes the rarest of everything rare", () => {
    for (const { room } of players) expect(ROOMS.map(({ id }) => id)).toContain(room);
    for (const ware of wares) if (ware.kind === "room") expect(ROOMS.map(({ id }) => id)).toContain(ware.room);
    expect(new Set(trophies.map(rarityOf)).size).toBe(4);
  });
});
