/* What Embers knows without a page: a winter that can be done again, cards that do what they say, and a box that survives rubbish. */
import { describe, expect, it } from "vitest";

import { aimOf, cardNames, costOf, figureOf, recipeOf, wordsOf, type Card, type CardName } from "../site/samples/embers/rules/cards.js";
import { charmNames, type CharmName } from "../site/samples/embers/rules/charms.js";
import { creatureNames, creatures, meetings, type CreatureName } from "../site/samples/embers/rules/creatures.js";
import { below, diceOf, seedFrom, tidySeed } from "../site/samples/embers/rules/dice.js";
import type { Fight, Foe, Heard } from "../site/samples/embers/rules/fight.js";
import { coldAfter, coldNow, fates, figureNow } from "../site/samples/embers/rules/foresee.js";
import { beginRun, choices, nextStops, step, winters, type Action, type Run } from "../site/samples/embers/rules/run.js";
import { tellOf } from "../site/samples/embers/rules/tell.js";
import { makeWay, NIGHTS, roadsTo, stopAt, type Stop } from "../site/samples/embers/rules/way.js";
import { relive, revive, written } from "../site/samples/embers/store.js";

/** Does it, and it has to have worked. */
function done(run: Run, action: Action): Run {
  const next = step(run, action);
  if (!next) throw new Error(`It can’t ${action.do} at the ${run.place.at}`);
  return next.run;
}
const fightOf = (run: Run): Fight => {
  if (run.place.at !== "fight") throw new Error(`No fight, but ${run.place.at}`);
  return run.place.fight;
};
/** A fight set up by hand: these cards held, those creatures there. */
function table(held: CardName[], { foes = ["hare"] as CreatureName[], better = false, charms = [] as CharmName[], coal = 60, pile = [] as CardName[], ...rest }: Partial<Omit<Fight, "foes" | "pile">> & { foes?: CreatureName[]; better?: boolean; charms?: CharmName[]; coal?: number; pile?: CardName[] } = {}): Run {
  let made = 0;
  const card = (kind: CardName): Card => ({ id: `c${made++}`, kind, ...(better && { better }) });
  const hand = held.map(card);
  const under = pile.map(card);
  const fight: Fight = {
    foes: foes.map((kind, at): Foe => ({ id: `foe${at}`, kind, life: 50, most: 50, shell: 0, burn: 0, smoke: 0, might: 0, move: Object.keys(creatures[kind].moves)[0], step: 0, angry: false })),
    hard: false, turn: 1, warmth: 3, later: 0, shelter: 0, kindling: 0, hand, pile: under, ashes: [], gone: [], habits: [], played: 0, lit: false, asks: null, frosts: 0, ...rest,
  };
  return { ...beginRun("TABLE"), coal, charms, had: charms, deck: [...hand, ...under], path: [0], place: { at: "fight", fight } };
}
const play = (run: Run, card = "c0", on?: string) => done(run, { do: "play", card, ...(on && { on }) });

/** Goes about it any old way, but always the same one. */
function wander(seed: string, winter: number, each?: (run: Run, action: Action, next: Run) => void) {
  const dice = diceOf(`${seed} wanderer`);
  let run = beginRun(seed, winter);
  const did: Action[] = [];
  while (run.place.at !== "over") {
    const all = choices(run);
    expect(all.length, `nothing to be done at the ${run.place.at}`).toBeGreaterThan(0);
    // It ends its turn when it has nothing better to do, or it'd never see the second night.
    const some = all.length > 1 ? all.filter((action) => action.do !== "end") : all;
    const action = some[below(dice, "way", some.length)];
    const next = step(run, action);
    expect(next, `${JSON.stringify(action)} was offered, and can’t be done`).not.toBeNull();
    each?.(run, action, next!.run);
    run = next!.run;
    did.push(action);
    expect(did.length, "it goes on for ever").toBeLessThan(6000);
  }
  return { run, did };
}

describe("a winter", () => {
  it("is the same for the same name, whoever sets out in it", () => {
    expect(beginRun("FROSTY", 1)).toEqual(beginRun("FROSTY", 1));
    expect(beginRun("FROSTY").way).not.toEqual(beginRun("FROSTIER").way);
    const { run, did } = wander("AGAIN", 0);
    expect(did.reduce(done, beginRun("AGAIN"))).toEqual(run);
  });

  it("always has something to do, and always ends", () => {
    const places = new Set<string>();
    for (let count = 0; count < 120; count++) wander(`WANDER${count}`, count % winters.length, (run) => places.add(run.place.at === "find" ? run.place.find : run.place.at));
    for (const place of ["shelf", "way", "fight", "spoils", "fire", "trader"]) expect(places, place).toContain(place);
  });

  it("leaves the run it's given as it was", () => {
    wander("UNTOUCHED", 2, (run, action) => {
      const was = structuredClone(run);
      step(run, action);
      expect(run).toEqual(was);
    });
  });

  it("won't be talked into what isn't on offer", () => {
    const run = beginRun("NO", 0);
    for (const action of [{ do: "go", lane: 0 }, { do: "end" }, { do: "rest" }, { do: "leave" }, { do: "charm", charm: "a crown" as CharmName }, { do: "play", card: "c0" }] as Action[]) expect(step(run, action)).toBeNull();
    const out = done(run, choices(run)[0]);
    expect(step(out, { do: "go", lane: 99 })).toBeNull();
  });

  it("has a way through from everywhere, and nothing crosses", () => {
    for (let count = 0; count < 300; count++) {
      const way = makeWay(diceOf(`WAY${count}`));
      expect(way).toHaveLength(NIGHTS);
      expect(way[NIGHTS - 1].map((stop) => stop.kind)).toEqual(["last"]);
      way.forEach((night, at) => {
        for (const stop of night) {
          if (at < NIGHTS - 1) expect(stop.to.length).toBeGreaterThan(0);
          for (const lane of stop.to) expect(way[at + 1].some((next) => next.lane === lane)).toBe(true);
          if (at) expect(way[at - 1].some((from) => from.to.includes(stop.lane)), "somewhere nobody can get to").toBe(true);
          for (const other of night) if (other.lane > stop.lane) expect(Math.max(...stop.to)).toBeLessThanOrEqual(Math.min(...other.to));
        }
      });
    }
  });

  it("knows every road to a place, and what can still be reached from there", () => {
    /** Every road there is, walked one by one. */
    const walk = (way: Stop[][], from: Stop): Stop[][] => (from.to.length ? from.to.flatMap((lane) => walk(way, stopAt(way, from.night + 1, lane)!)).map((road) => [from, ...road]) : [[from]]);
    for (let count = 0; count < 40; count++) {
      const way = makeWay(diceOf(`ROADS${count}`));
      const starts = way[count % 5].slice(0, 2);
      const roads = starts.flatMap((start) => walk(way, start));
      for (const to of way.flat()) {
        const through = roads.filter((road) => road.includes(to));
        const { there, after } = roadsTo(way, starts, to);
        expect(there).toEqual(new Set(through.flatMap((road) => road.slice(0, road.indexOf(to) + 1))));
        expect(after).toEqual(new Set(through.flatMap((road) => road.slice(road.indexOf(to) + 1))));
      }
    }
  });

  it("tidies a name into one that can be sent", () => {
    expect(tidySeed("  frosty  morning! ")).toBe("FROSTY-MORNING");
    expect(tidySeed("nieve ñandú")).toBe("NIEVE-ÑANDÚ");
    expect(tidySeed("—")).toBe("");
    expect(seedFrom(0.1, 0.9)).toMatch(/^[A-Z0-9]{6}$/);
  });
});

describe("the cards", () => {
  it("all say what they do, seasoned or not, with the figures they do it with", () => {
    for (const kind of cardNames) for (const better of [false, true]) {
      expect(wordsOf({ kind, better }), kind).not.toMatch(/[{}]|undefined|NaN/);
      expect(costOf({ kind, better }) ?? 1).toBeGreaterThanOrEqual(0);
    }
    expect(cardNames.length).toBeGreaterThanOrEqual(36);
    expect(charmNames).toHaveLength(12);
    expect(creatureNames.length).toBeGreaterThanOrEqual(8);
  });

  it("can each be played, and gets better by the fire", () => {
    for (const kind of cardNames) for (const better of [false, true]) {
      const run = table([kind, "ember", "cloak"], { better, foes: ["hare", "wolf"], pile: ["ember", "ember", "ember"] });
      fightOf(run).foes[0].burn = 2;
      const after = play(run, "c0", aimOf(kind) === "one" ? "foe0" : undefined);
      expect(fightOf(after).hand.some((card) => card.id === "c0"), kind).toBe(false);
    }
  });

  it("aren't thrown away on what they'd do nothing to", () => {
    const run = table(["fan", "back", "feed"], { foes: ["hare", "wolf"] });
    const offered = (of: Run) => choices(of).flatMap((action) => (action.do === "play" ? [`${action.card} ${action.on ?? ""}`.trim()] : []));
    // There's still a card to feed the coal with.
    expect(offered(run)).toEqual(["c2"]);
    expect(step(run, { do: "play", card: "c0", on: "foe0" })).toBeNull();
    fightOf(run).foes[1].burn = 3;
    expect(offered(run)).toEqual(["c0 foe1", "c1 foe1", "c2"]);
    expect(step(run, { do: "play", card: "c0", on: "foe0" })).toBeNull();
    expect(fightOf(play(run, "c0", "foe1")).foes[1].burn).toBe(6);
    // What the kindling adds is a hit like any other.
    fightOf(run).kindling = 5;
    expect(fightOf(play(run, "c1", "foe0")).foes[0].life).toBe(45);
    expect(offered(table(["feed"]))).toEqual([]);
  });

  it("hit through ice, but burn goes round it", () => {
    const run = table(["ember", "flint"]);
    fightOf(run).foes[0].shell = 4;
    const hit = play(run, "c0", "foe0");
    expect(fightOf(hit).foes[0]).toMatchObject({ life: 48, shell: 0 });
    const lit = done(play(run, "c1", "foe0"), { do: "end" });
    expect(fightOf(lit).foes[0]).toMatchObject({ life: 46, burn: 3 });
  });

  it("spend kindling on the next Fire card that hits, once for every hit", () => {
    const run = table(["twigs", "flint", "sparks", "ember"], { warmth: 9 });
    const ready = play(run);
    expect(fightOf(ready).kindling).toBe(2);
    const burning = play(ready, "c1", "foe0");
    expect(fightOf(burning).kindling).toBe(2);
    const sparked = play(burning, "c2", "foe0");
    expect(fightOf(sparked).foes[0].life).toBe(50 - 3 * (2 + 2));
    expect(fightOf(sparked).kindling).toBe(0);
  });

  it("feed the coal with another card, that's back for the next fight", () => {
    const run = table(["feed", "frost"], { pile: ["ember"] });
    const asked = play(run);
    expect(fightOf(asked).asks).not.toBeNull();
    expect(step(asked, { do: "play", card: "c1" })).toBeNull();
    const fed = done(asked, { do: "feed", card: "c1" });
    expect(fightOf(fed)).toMatchObject({ warmth: 5, asks: null });
    expect(fightOf(fed).gone.map((card) => card.kind)).toEqual(["frost"]);
    expect(fed.deck).toHaveLength(3);
  });

  it("keep shelter only with the ring", () => {
    const quiet = { foes: ["bear"] as CreatureName[], shelter: 12 };
    expect(fightOf(done(table([], quiet), { do: "end" })).shelter).toBe(0);
    expect(fightOf(done(table([], { ...quiet, habits: [{ kind: "ring", better: false, id: "ring" }] }), { do: "end" })).shelter).toBe(12);
  });
});

describe("what's out there", () => {
  it("does what it was showing, that hard", () => {
    for (const [kind, { moves }] of Object.entries(creatures)) for (const [name, move] of Object.entries(moves)) {
      const run = table([], { foes: [kind as CreatureName] });
      Object.assign(fightOf(run).foes[0], { move: name, smoke: 1 });
      const [hard, times] = move.hits ?? [0, 0];
      const cold = coldNow(run);
      expect(cold.coal, `${kind} ${name}`).toBe(Math.max(0, hard - 1) * times);
      const heard: Heard[] = [];
      const after = step(run, { do: "end" }, (each) => heard.push(each))!.run;
      expect(60 - after.coal, `${kind} ${name}`).toBe(cold.coal);
      expect(heard.find((each) => each.what === "act")).toMatchObject({ move: { name: move.name } });
    }
  });

  it("is met where it belongs, one, two or more at a time", () => {
    for (const [rank, all] of Object.entries(meetings)) for (const kinds of all) for (const kind of kinds) expect(creatureNames, `${rank} ${kind}`).toContain(kind);
  });

  it("puts the coal out, unless there's a stub to light it from", () => {
    const hit = (charms: CharmName[]) => {
      const run = table([], { foes: ["wolf"], coal: 1, charms });
      fightOf(run).foes[0].move = "bite";
      return done(run, { do: "end" });
    };
    const over = hit([]);
    expect(over.place).toEqual({ at: "over", won: false });
    expect(choices(over)).toEqual([]);
    const saved = hit(["stub"]);
    expect(saved.place.at).toBe("fight");
    expect(saved.charms).toEqual([]);
  });
});

describe("the last night", () => {
  it("is over when it is, and there's a thaw", () => {
    const run = table(["ember"], { foes: ["night"] });
    fightOf(run).foes[0].life = 5;
    const last = { ...run, path: beginRun("TABLE").way.map(() => 0) };
    const won = play(last, "c0", "foe0");
    expect(won.place).toEqual({ at: "over", won: true });
    expect(won.tally).toMatchObject({ last: "ember", felled: 1 });
    expect(play(run, "c0", "foe0").place.at).toBe("spoils");
  });
});

describe("what can be known", () => {
  it("is what a card comes to when it's played", () => {
    const run = table(["log"], { kindling: 3, charms: ["tooth"] });
    const card = fightOf(run).hand[0];
    expect(figureNow(run, fightOf(run), card, "hit")).toBe(17 + 3 + 4);
    expect(fates(run, { do: "play", card: "c0", on: "foe0" }).foe0.life).toBe(50 - 24);
    expect(run.place.at === "fight" && run.place.fight.foes[0].life).toBe(50);
  });

  it("is what a card would spare the coal, but not what it would draw", () => {
    const run = table(["cloak", "hands"], { pile: ["frost"] });
    Object.assign(fightOf(run).foes[0], { kind: "wolf", move: "bite" });
    const cold = coldNow(run).coal;
    expect(coldAfter(run, { do: "play", card: "c0" })!.coal).toBe(cold - 5);
    expect(coldAfter(run, { do: "play", card: "c1" })).toBeNull();
  });

  it("can be taken back, and what couldn't be known can't", () => {
    const run = table(["ember", "hands"], { pile: ["cloak"] });
    expect(step(run, { do: "play", card: "c0", on: "foe0" })!.luck).toBe(false);
    expect(step(run, { do: "play", card: "c1" })!.luck).toBe(true);
    expect(step(run, { do: "end" })!.luck).toBe(true);
  });

  it("is told in words", () => {
    const run = table(["ember"]);
    const beats: { heard: Heard; run: Run }[] = [];
    step(run, { do: "play", card: "c0", on: "foe0" }, (heard, now) => beats.push({ heard, run: structuredClone(now) }));
    expect(tellOf(beats)).toMatch(/6/);
    expect(tellOf(beats)).toContain(creatures.hare.name);
  });
});

describe("the box", () => {
  const { run, did } = wander("KEPT", 1);
  it("keeps a winter as what was done in it", () => {
    const text = written({ going: { seed: "KEPT", winter: 1, did }, past: [], cards: ["ember"], charms: ["stub"], creatures: ["hare"], open: 1, told: true });
    const back = revive(text);
    expect(back.told).toBe(true);
    expect(back.open).toBe(1);
    expect(relive(back.going!).run).toEqual(run);
  });

  it("goes as far as it makes sense", () => {
    const broken = relive({ seed: "KEPT", winter: 1, did: [...did.slice(0, 5), { do: "go", lane: 77 }, ...did.slice(5)] });
    expect(broken.did).toEqual(did.slice(0, 5));
    expect(choices(broken.run).length).toBeGreaterThan(0);
  });

  it("can be full of rubbish", () => {
    const fresh = revive(null);
    expect(fresh.going).toBeNull();
    for (const text of ["", "{", "[]", "7", "null", '"embers"', '{"version":99,"open":4}']) expect(revive(text)).toEqual(fresh);
    const odd = revive(JSON.stringify({ version: 1, going: { seed: 4, did: "no" }, past: [null, {}, { seed: "A" }], cards: ["ember", "dragon"], charms: 3, open: 1e9, told: "yes" }));
    expect(odd).toMatchObject({ going: null, past: [], cards: ["ember"], charms: [], open: winters.length - 1, told: false });
    expect(relive({ seed: "ODD", winter: 0, did: [{ do: "sing" } as unknown as Action, null as unknown as Action].filter(Boolean) }).did).toEqual([]);
  });

  it("knows the way on from anywhere it stops", () => {
    for (const many of [1, 2, 9, 40]) {
      const { run: there } = relive({ seed: "KEPT", winter: 1, did: did.slice(0, many) });
      if (there.place.at === "way") expect(nextStops(there).length).toBeGreaterThan(0);
      if (there.place.at !== "over") expect(choices(there).length).toBeGreaterThan(0);
      expect(figureOf({ kind: "ember" }, "hit")).toBe(recipeOf("ember").hit![0]);
    }
  });
});
