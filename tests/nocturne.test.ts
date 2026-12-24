import { describe, expect, it } from "vitest";

import { clock, filmOf, films, isFilm, minutes, tonight, type FilmId } from "../site/samples/nocturne/films.js";
import { friends } from "../site/samples/nocturne/company.js";
import { hallOf } from "../site/samples/nocturne/hall.js";
import { evening, featured, finished, forget, fresh, join, keep, leave, partway, pass, pile, programme, progress, rate, resumeAt, revive, saw, search, shelves, suits, watcher, whereabouts, type House } from "../site/samples/nocturne/model.js";
import { posters } from "../site/samples/nocturne/posters/index.js";
import { beatsBetween, chapterAt, cueAt, hasReel, reels, type ReelId } from "../site/samples/nocturne/reels.js";
import { createSleep } from "../site/samples/nocturne/sleep.js";
import { crownsOver, headOf, saysAt } from "../site/samples/nocturne/stalls.js";
import { windows } from "../site/samples/nocturne/windows.js";

const titles = (query: string, sieve = {}) => search(query, sieve).map(({ film }) => film.id);
const guest = () => join(fresh(), "Somebody New");

describe("the films", () => {
  it("are twenty-four, each with a poster, and six of them in the building", () => {
    expect(films).toHaveLength(24);
    expect(new Set(films.map(({ title }) => title)).size).toBe(24);
    expect(Object.keys(posters).sort()).toEqual(films.map(({ id }) => id).sort());
    expect(tonight.map(({ id }) => id).sort()).toEqual(Object.keys(reels).sort());
    for (const film of films) expect(hasReel(film.id)).toBe(!film.away);
  });
  it("say how long they are, and how long that is", () => {
    expect(clock(220)).toBe("3:40");
    expect(clock(5.9)).toBe("0:05");
    expect(minutes(31)).toBe("1 minute");
    expect(minutes(228)).toBe("4 minutes");
  });
  it("say where the other eighteen are, in a sentence somebody could say", () => {
    const away = films.flatMap((film) => film.away ?? []);
    expect(away).toHaveLength(18);
    for (const { where, back } of away) {
      // "The print is …." and "It’s back …."
      expect(where).toMatch(/^(at|in|on|with|being|somewhere|under|between|behind) /);
      expect(back).toMatch(/^[a-zA-Z]/);
      expect(back).not.toMatch(/^back/i);
      for (const part of [where, back]) expect(part).not.toMatch(/[.;:]$|^\s|\s$/);
    }
    expect(new Set(away.map(({ where }) => where)).size).toBe(18);
  });
  it("are each hung in the window under their own names", () => {
    for (const id of Object.keys(windows) as ReelId[]) for (const shape of ["wide", "tall"] as const) {
      const { second, look, lines, name } = windows[id][shape];
      expect(lines.join(" ")).toBe(filmOf(id).title);
      expect(second).toBeLessThan(filmOf(id).long);
      expect(look.point[0]).toBeLessThan(400);
      expect(look.point[1]).toBeLessThan(200);
      // Where the name starts is where that point of the picture is.
      expect(look.to).toEqual(name.slice(0, 2));
    }
  });
});

describe("the reels", () => {
  for (const id of Object.keys(reels) as ReelId[]) {
    it(`of ${filmOf(id).title} fit inside it, in order`, () => {
      const { chapters, cues, beats, trailer } = reels[id];
      const { long } = filmOf(id);
      expect(chapters[0].from).toBe(0);
      const inOrder = (times: number[]) => expect(times).toEqual([...times].sort((a, b) => a - b));
      inOrder(chapters.map(({ from }) => from));
      inOrder(beats.map(({ at }) => at));
      cues.forEach(({ from, to }, index) => {
        expect(to).toBeGreaterThan(from);
        expect(to).toBeLessThanOrEqual(long);
        // Two things are never said at once.
        if (index) expect(from).toBeGreaterThanOrEqual(cues[index - 1].to);
      });
      for (const { at, who } of beats) {
        expect(at).toBeLessThan(long);
        expect([0, 1, 2]).toContain(who);
      }
      for (const [from, much] of trailer) expect(from + much).toBeLessThanOrEqual(long);
    });
  }
  it("know where they are", () => {
    const { chapters, cues, beats } = reels.water;
    expect(chapterAt(chapters, 0)).toBe(0);
    expect(chapterAt(chapters, chapters[1].from)).toBe(1);
    expect(chapterAt(chapters, 1e4)).toBe(chapters.length - 1);
    expect(cueAt(cues, cues[0].from)).toBe(cues[0]);
    expect(cueAt(cues, cues[0].to)).not.toBe(cues[0]);
    const first = beats[0];
    expect(beatsBetween(beats, first.at - 0.1, first.at)).toEqual([first]);
    // Sent somewhere else, nobody gasps at what they were taken past.
    expect(beatsBetween(beats, 0, 200)).toEqual([]);
  });
});

describe("where you were", () => {
  it("is kept, but not for a glance", () => {
    const house = guest();
    expect(saw(house, "water", 2)).toBe(house);
    const later = saw(house, "water", 90);
    expect(resumeAt(watcher(later), "water")).toBe(90);
    expect(progress(watcher(later), "water")).toBeCloseTo(90 / 230);
    expect(partway(watcher(later))).toEqual(["water"]);
  });
  it("is the end once the credits are running, and the beginning after that", () => {
    const house = saw(guest(), "water", 224);
    expect(progress(watcher(house), "water")).toBe(1);
    expect(resumeAt(watcher(house), "water")).toBe(0);
    expect(finished(watcher(house))).toEqual(["water"]);
    // Begun again, it's partway and still seen.
    const again = watcher(saw(house, "water", 40));
    expect(partway(again)).toEqual(["water"]);
    expect(finished(again)).toEqual(["water"]);
    expect(watcher(forget(house, "water")).watched).toEqual({});
  });
  it("is said the same way wherever it's said", () => {
    const who = watcher(fresh());
    expect((["lamp", "water", "cat", "keeper"] as FilmId[]).map((id) => whereabouts(who, filmOf(id)))).toEqual(["2 minutes left", "Seen it", "Back on Friday, she says", "4 minutes"]);
  });
  it("belongs to whoever was watching", () => {
    const house = saw(guest(), "king", 50);
    const wren: House = { ...house, who: "wren" };
    expect(watcher(wren).watched.king).toBeUndefined();
  });
});

describe("the shelves", () => {
  it("begin with what you were in the middle of", () => {
    const rows = shelves(watcher(fresh()));
    expect(rows[0].name).toBe("Carry on");
    expect(rows[0].films[0].id).toBe("lamp");
    expect(rows.some(({ name }) => name === "Because you stayed to the end of Low Water")).toBe(true);
    for (const row of rows) expect(new Set(row.films.map(({ id }) => id)).size).toBe(row.films.length);
  });
  it("don't pretend to know somebody who has just sat down", () => {
    const rows = shelves(watcher(guest())).map(({ id }) => id);
    expect(rows).not.toContain("on");
    expect(rows).not.toContain("because");
    expect(rows[0]).toBe("tonight");
  });
  it("put something in the window that can be watched", () => {
    expect(featured(watcher(fresh())).id).toBe("lamp");
    expect(featured(watcher(guest())).away).toBeUndefined();
    // What's on in the corner is on already.
    expect(featured(watcher(fresh()), "lamp").id).toBe("east");
    const first = featured(watcher(guest())).id;
    expect(featured(watcher(guest()), first).id).not.toBe(first);
  });
  it("find what goes with what", () => {
    expect(suits("tall", 5).map(({ id }) => id)).toContain("volcano");
    expect(suits("tall", 30)).toHaveLength(23);
  });
});

describe("looking for something", () => {
  it("goes by the start of any word, in any order, with or without accents", () => {
    expect(titles("low")[0]).toBe("water");
    expect(titles("water low")).toEqual(["water"]);
    expect(titles("KÈEPER")[0]).toBe("keeper");
    expect(titles("rhubarb")).toEqual([]);
  });
  it("knows who's in it, and says so", () => {
    const [found] = search("fennimore");
    expect(found.film.id).toBe("lamp");
    expect(found.by).toBe("Ada Fennimore");
    expect(search("lamp")[0].by).toBeUndefined();
  });
  it("can be kept to a genre, a mood, or what's in the building", () => {
    expect(titles("", { genre: "Horror" }).sort()).toEqual(["birches", "landing"]);
    expect(titles("", { here: true })).toHaveLength(6);
    expect(titles("", { genre: "Horror", here: true })).toEqual([]);
    for (const id of titles("", { mood: "Nobody speaks" })) expect(filmOf(id).moods).toContain("Nobody speaks");
    expect(titles("")).toHaveLength(24);
  });
});

describe("a list, a rating and a pile", () => {
  it("are kept, and can be taken back", () => {
    const kept = keep(guest(), "cat", true);
    expect(watcher(kept).list).toEqual(["cat"]);
    expect(watcher(keep(kept, "cat", true)).list).toEqual(["cat"]);
    expect(watcher(keep(kept, "cat", false)).list).toEqual([]);
    expect(watcher(rate(kept, "cat", 4.5)).rated.cat).toBe(4.5);
    expect(watcher(rate(rate(kept, "cat", 4.5), "cat", 0)).rated).toEqual({});
    // The cat is out on loan, and nobody can sit up for that.
    expect(evening(watcher(kept))).toBe(0);
    expect(evening(watcher(keep(kept, "water", true)))).toBe(230);
    // In their order, and from where each was left.
    const both = watcher(saw(keep(keep(kept, "water", true), "king", true), "king", 125));
    expect(programme(both)).toEqual(["water", "king"]);
    expect(evening(both)).toBe(230 + 225 - 125);
  });
  it("leaves out of the pile what's been seen, kept or turned down", () => {
    const house = pass(keep(saw(guest(), "water", 228), "cat", true), "nil", true);
    const dealt = pile(house).map(({ id }) => id);
    expect(dealt).toHaveLength(21);
    for (const id of ["water", "cat", "nil"] as FilmId[]) expect(dealt).not.toContain(id);
    expect(pile(house).map(({ id }) => id)).toEqual(dealt);
  });
});

describe("the sleep timer", () => {
  const setUp = (film: FilmId, at: number) => {
    let told = (_: number) => {};
    const projector = { at, showing: { film, mode: "film" as const, playing: true, ready: true, over: false, speed: 1 }, paused: 0, pause: () => void projector.paused++, onTick: (tick: (at: number) => void) => ((told = tick), () => {}) };
    const sleep = createSleep(projector);
    return { projector, sleep, to: (second: number) => told((projector.at = second)) };
  };
  it("gets dark over half a minute, and stops it just short of the next chapter", () => {
    const { projector, sleep, to } = setUp("water", 100);
    sleep.choose("chapter");
    to(150);
    expect(sleep.dim).toBe(0);
    to(176);
    expect(sleep.dim).toBeGreaterThan(0.4);
    expect(sleep.dim).toBeLessThan(0.6);
    to(189.9);
    expect([sleep.dim, projector.paused, sleep.now.asleep]).toEqual([1, 1, true]);
    sleep.wake();
    expect([sleep.dim, sleep.now.asleep]).toEqual([0, false]);
  });
  it("goes by the clock when that's what was asked, and being sent on ahead isn't time passing", () => {
    const { projector, sleep, to } = setUp("water", 10);
    sleep.choose("one");
    to(100);
    for (let second = 100; second <= 159; second += 0.5) to(second);
    expect([projector.paused, sleep.now.set]).toEqual([0, "one"]);
    to(159.5);
    to(160);
    expect([projector.paused, sleep.now.set]).toEqual([1, null]);
  });
});

describe("the hall", () => {
  it("has its lamps on the wall and its door beside the picture, whatever shape it is", () => {
    for (const [width, height, left, top] of [[1280, 756, 144, 64], [1920, 1036, 220, 60], [390, 800, 0, 145], [320, 524, 0, 64]]) {
      const picture = { left, top, width: width - left * 2, height: (width - left * 2) / 2 };
      const { lamps, door } = hallOf(width, height, picture);
      for (const { x, y, size } of lamps) {
        expect(x - size / 2).toBeGreaterThanOrEqual(0);
        expect(x + size / 2).toBeLessThanOrEqual(width);
        expect(y).toBeGreaterThan(0);
        // On the wall, and not on the picture.
        expect(x + size / 2 <= left || x - size / 2 >= width - left || y + size / 2 <= top).toBe(true);
      }
      expect(door.x + door.size / 2 <= left || door.y >= top + picture.height).toBe(true);
    }
  });
});

describe("the row in front", () => {
  const [laptop, small] = [{ width: 1366, height: 232, floor: 232 }, { width: 320, height: 324, floor: 190 }];
  it("says it over its heads, while that's under the picture", () => {
    for (const friend of friends) expect(saysAt(friend, laptop, -40)).toEqual({ ...headOf(friend, laptop), left: false, lifts: 0 });
  });
  it("says it beside them, when the picture comes down that far", () => {
    for (const friend of friends) {
      const { x, y, lifts } = saysAt(friend, laptop, 36);
      // The top of it is under the picture, and it begins where the head ends.
      expect(y - 72).toBeGreaterThan(36);
      expect(x).toBeGreaterThan(headOf(friend, laptop).x + 40);
      expect(lifts).toBe(0);
    }
  });
  it("moves the film's own words up, where there's no beside", () => {
    for (const friend of friends) expect(saysAt(friend, small, 40)).toMatchObject({ ...headOf(friend, small), lifts: 40 - headOf(friend, small).y + 72 });
    expect(crownsOver(small, 40)).toBeLessThan(saysAt(friends[0], small, 40).lifts);
    expect(crownsOver(small, 20)).toBe(0);
  });
});

describe("the people in the house", () => {
  it("come and go, but never all of them", () => {
    const house = guest();
    expect(watcher(house).name).toBe("Somebody New");
    expect(join(house, "   ")).toBe(house);
    let left = house;
    for (const { id } of house.profiles) left = leave(left, id);
    expect(left.profiles).toHaveLength(1);
  });
});

describe("what was written down", () => {
  it("is read back as it was", () => {
    const house = rate(saw(guest(), "king", 77), "king", 3.5);
    expect(revive(JSON.stringify(house))).toEqual(house);
  });
  it("survives rubbish", () => {
    for (const text of [null, "", "{", "null", "[]", '{"version":9}', '{"version":1,"profiles":[]}', '{"version":1,"profiles":[7,{"id":3}]}']) expect(revive(text)).toEqual(fresh());
    const odd = revive(JSON.stringify({ version: 1, who: "nobody", speed: 90, volume: "loud", size: "enormous", turn: null, profiles: [{ id: "a", name: "A", watched: { water: { at: 1e9 }, nosuch: { at: 2 } }, list: ["water", "water", "nosuch", 4], rated: { water: 11, east: 4 } }, { id: "a", name: "Also A" }] }));
    expect(odd.who).toBe("a");
    expect(odd.profiles).toHaveLength(1);
    expect(odd.profiles[0].list).toEqual(["water"]);
    expect(odd.profiles[0].rated).toEqual({ east: 4 });
    expect(odd.profiles[0].watched.water?.at).toBe(230);
    expect([odd.speed, odd.volume, odd.size]).toEqual([1, 0.7, "medium"]);
    expect(isFilm("nosuch")).toBe(false);
  });
});
