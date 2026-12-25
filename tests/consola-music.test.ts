import { describe, expect, it } from "vitest";

import { makeClock } from "../site/samples/consola/clock.js";
import { chordOf, pitchOf, readLine, stepsOf } from "../site/samples/consola/music.js";
import { begin, chordAt, mostOf, NEAR, pass, press, release, RIGHT, scoreAt, timesOf, type Note, type Take } from "../site/samples/consola/plectrum.js";
import { begin as beginSave } from "../site/samples/consola/save.js";
import { sizesFor } from "../site/samples/consola/shelf.js";
import { BAR, setOut, songs } from "../site/samples/consola/songs.js";
import { beginHeart, beginReading, beside, FIRST, HIGHEST, isBlack, keysFrom, keysIn, LOWEST, nameOf, paceBy, read, recall, shareOf, SLIPS, startFor, typed, type Heart } from "../site/samples/consola/spinet.js";
import { rollOf, tunes, type Step } from "../site/samples/consola/tunes.js";

describe("music as it's written down", () => {
  it("knows a note and a chord by name, and says so when there's no such thing", () => {
    expect(pitchOf("a4")).toBe(69);
    expect(pitchOf("c4")).toBe(60);
    expect(pitchOf("f#2")).toBe(42);
    expect(chordOf("Am")).toEqual({ root: 9, notes: [0, 3, 7] });
    expect(chordOf("F#7")).toEqual({ root: 6, notes: [0, 4, 10] });
    expect(() => pitchOf("h4")).toThrow();
    expect(() => chordOf("Hm")).toThrow();
  });
  it("reads a line: a note, more of it, and nothing", () => {
    expect(readLine("c4 - . e4 | - -")).toEqual([{ at: 0, what: "c4", long: 2 }, { at: 3, what: "e4", long: 3 }]);
    expect(stepsOf("c4 - . e4 | - -")).toBe(6);
  });
});

describe("the songs of Plectrum", () => {
  it.each(songs.map((song) => [song.name, song] as const))("%s is whole bars, and every hand has as many of them", (_, song) => {
    const wide = BAR * song.steps;
    for (const { lead, road, chords } of Object.values(song.parts)) {
      expect(stepsOf(lead)).toBe(chords.split("|").length * wide);
      expect(stepsOf(road)).toBe(stepsOf(lead));
    }
    for (const groove of [...Object.values(song.grooves), song.fill]) for (const line of Object.values(groove)) expect(line).toHaveLength(wide);
  });
  it.each(songs.map((song) => [song.name, song] as const))("%s never asks for a note that isn't heard, nor for two on one string at once", (_, song) => {
    const { notes, band, long } = setOut(song);
    const heard = new Set(band.filter(({ voice }) => voice === "lead").map(({ at }) => at.toFixed(4)));
    for (const { at } of notes) expect(heard).toContain(at.toFixed(4));
    for (const lane of [0, 1, 2, 3]) {
      const own = notes.filter((note) => note.lane === lane);
      // However late the first is struck and however early the next, it's never both of them.
      own.slice(1).forEach((note, index) => expect(note.at - own[index].at - own[index].long).toBeGreaterThan(RIGHT * 2));
    }
    expect(notes[notes.length - 1].at).toBeLessThan(long);
    expect(long).toBeGreaterThan(55);
    expect(long).toBeLessThan(95);
  });
  it("gets harder from one to the next, and each can be beaten", () => {
    const thick = songs.map((song) => setOut(song).notes.length / setOut(song).long);
    expect([...thick].sort((a, b) => a - b)).toEqual(thick);
    expect(songs.map(({ hard }) => hard)).toEqual([1, 2, 3]);
    const { players } = beginSave();
    for (const song of songs) for (const { songs: bests } of Object.values(players)) expect(bests[`plectrum/${song.id}`] ?? 0).toBeLessThan(mostOf(setOut(song).notes, setOut(song).beat));
  });
});

describe("the clock a song goes by", () => {
  it("goes by the page's time, and knows what it was a moment ago", () => {
    const clock = makeClock();
    clock.go(2, 1000);
    expect(clock.at(1500)).toBeCloseTo(2.5);
    clock.hear(1500, null);
    expect(clock.at(1400)).toBeCloseTo(2.4);
    expect(clock.when(3)).toBeNull();
    expect(clock.stop(1600)).toBeCloseTo(2.6);
    expect(clock.at(9000)).toBeCloseTo(2.6);
  });
  it("follows the speaker, whose seconds aren't quite the page's, and doesn't jump about with it", () => {
    const clock = makeClock();
    clock.go(0, 0);
    let before = 0;
    for (let picture = 1; picture <= 60 * 80; picture++) {
      const now = picture * (1000 / 60);
      // A sound card that runs a two-thousandth fast, and tells the time in lumps of ten milliseconds.
      const heard = 5 + Math.floor((now * 1.0005) / 10) / 100;
      clock.hear(now, heard);
      const at = clock.at(now);
      expect(at).toBeGreaterThan(before);
      expect(at - before).toBeLessThan(0.021);
      before = at;
    }
    // After eighty seconds the page alone would be forty milliseconds out.
    expect(Math.abs(before - 80 * 1.0005)).toBeLessThan(0.012);
    expect(clock.when(80)! - 5).toBeCloseTo(80, 1);
  });
  it("goes back to it at once when the speaker was held up", () => {
    const clock = makeClock();
    clock.go(0, 0);
    clock.hear(16, 1.016);
    clock.hear(1016, 1.716);
    expect(clock.at(1016)).toBeCloseTo(0.716);
  });
});

const notes: Note[] = [{ at: 1, lane: 0, long: 0 }, { at: 1.5, lane: 1, long: 0 }, { at: 1.5, lane: 3, long: 0 }, { at: 2, lane: 2, long: 1 }, { at: 4, lane: 0, long: 0 }];
const BEAT = 0.5;
describe("Plectrum", () => {
  it("is dead on, near, or nothing at all", () => {
    const at = (off: number) => press(notes, begin(notes), 0, 1 + off);
    expect(at(0.049)).toMatchObject({ how: "right", note: 0 });
    expect(at(-0.049)).toMatchObject({ how: "right", take: { score: 100, streak: 1 } });
    expect(at(0.119)).toMatchObject({ how: "near", take: { score: 60 } });
    expect(at(-0.13)).toMatchObject({ how: "empty", note: -1, take: { score: 0 } });
    expect(press(notes, begin(notes), 2, 1).how).toBe("empty");
  });
  it("costs nothing to play about while there's nothing to play", () => {
    let take = press(notes, begin(notes), 0, 1).take;
    expect(press(notes, take, 0, 0.1)).toMatchObject({ how: "free", take: { streak: 1 } });
    // But in the middle of it that's a wrong note.
    take = press(notes, take, 2, 1.45).take;
    expect(take).toMatchObject({ streak: 0, best: 1, score: 100 });
  });
  it("takes a chord one string at a time, in any order", () => {
    let take = pass(notes, begin(notes), 1.3, BEAT);
    take = press(notes, take, 3, 1.48).take;
    take = press(notes, take, 1, 1.52).take;
    expect(take).toMatchObject({ hits: 2, streak: 2, next: 3 });
    expect(chordAt(notes, 1)).toEqual([1, 2]);
    expect(chordAt(notes, 2)).toEqual([1, 2]);
    expect(chordAt(notes, 0)).toEqual([0]);
  });
  it("pays for holding on, as it goes, and takes nothing back for letting go", () => {
    let take = press(notes, pass(notes, begin(notes), 1.9, BEAT), 2, 2).take;
    expect(scoreAt(notes, take, 2.5, BEAT)).toBe(160);
    take = release(notes, take, 2, 2.5, BEAT);
    expect(take).toMatchObject({ score: 160, streak: 1, held: [null, null, null, null] });
    // A little before its end is its end.
    const whole = release(notes, press(notes, begin(notes), 2, 2).take, 2, 2.9, BEAT);
    expect(whole.score).toBe(220);
    expect(pass(notes, press(notes, begin(notes), 2, 2).take, 3.4, BEAT).score).toBe(220);
  });
  it("is worth more with every ten in a row, up to four times", () => {
    expect([0, 9, 10, 25, 30, 400].map(timesOf)).toEqual([1, 1, 2, 3, 4, 4]);
  });
  it("is over for one that nobody struck, and for the row", () => {
    const take = pass(notes, press(notes, begin(notes), 0, 1).take, 1.5 + NEAR + 0.01, BEAT);
    expect(take.fates).toEqual(["right", "missed", "missed", "coming", "coming"]);
    expect(take).toMatchObject({ streak: 0, best: 1, next: 3 });
  });

  /** Somebody who's never more than a few hundredths out, seen on a screen that shows so many pictures a second. */
  const play = (pictures: number, song = setOut(songs[2]), stumbles: (picture: number) => number = () => 0) => {
    const hands = song.notes.flatMap(({ at, lane, long }, index) => {
      const off = Math.sin(index * 12.9898) * 0.09;
      return [{ at: at + off, lane, down: true }, { at: at + off + (long || 0.04), lane, down: false }];
    }).sort((a, b) => a.at - b.at);
    let take: Take = begin(song.notes);
    let [before, hand, now] = [0, 0, 0];
    for (let picture = 1; now < song.long + 1; picture++) {
      now = picture / pictures + stumbles(picture);
      // What was pressed since the last picture is told before this one is drawn, with the moment it happened.
      for (; hand < hands.length && hands[hand].at <= now; hand++) {
        const { at, lane, down } = hands[hand];
        take = down ? press(song.notes, take, lane, at).take : release(song.notes, take, lane, at, song.beat);
      }
      take = pass(song.notes, take, before, song.beat);
      before = now;
    }
    return take;
  };
  it("is the same game at sixty pictures a second, at a hundred and twenty, and at nine", () => {
    const smooth = play(120);
    expect(smooth.hits).toBeGreaterThan(setOut(songs[2]).notes.length * 0.97);
    for (const pictures of [60, 144, 9]) expect({ ...play(pictures), fates: undefined, score: 0 }).toEqual({ ...smooth, fates: undefined, score: 0 });
    expect(Math.abs(play(60).score - smooth.score)).toBeLessThan(2);
  });
});

const steps: Step[] = [{ at: 0, long: 1, pitches: [60] }, { at: 1, long: 1, pitches: [64, 67] }, { at: 2, long: 2, pitches: [60] }, { at: 4, long: 1, pitches: [62] }];
describe("Spinet", () => {
  it("has every tune in whole bars, a chord to each, and nothing out of reach of the letters", () => {
    for (const tune of tunes) {
      const { steps, long, left } = rollOf(tune);
      expect(long % tune.bar, tune.name).toBe(0);
      expect(tune.chords.split(" ")).toHaveLength(long / tune.bar);
      for (const { pitches } of steps) for (const pitch of pitches) expect(Object.values(typed)).toContain(pitch - 60);
      // The left hand stays out of the way of the right one.
      for (const { pitch } of left) expect(pitch).toBeLessThan(60);
      expect(steps.length).toBeGreaterThan(40);
    }
  });
  it("has black keys between the white ones, and never one by itself at the end", () => {
    const keys = keysFrom(60, 8);
    expect(keys.filter(({ black }) => !black).map(({ pitch }) => pitch)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(keys.filter(({ black }) => black).map(({ pitch }) => pitch)).toEqual([61, 63, 66, 68, 70]);
    expect(keysFrom(64, 3).map(({ pitch }) => pitch)).toEqual([64, 65, 66, 67]);
    for (const { from, wide, black } of keys) if (black) expect(Math.abs(from + wide / 2 - Math.round(from + wide / 2))).toBeLessThan(0.2);
    expect(nameOf(60)).toBe("C 4");
    expect(nameOf(73)).toBe("C sharp 5");
  });
  it.each([[320, 520], [390, 800], [568, 276], [667, 331], [844, 346], [1024, 700], [1280, 756], [2560, 1396]])("has as many as fit at %i by %i, and none too narrow for a finger", (width, height) => {
    const { kind, unit } = sizesFor(width, height, 21);
    const { whites, wide } = keysIn(kind, unit, width);
    expect(whites).toBeGreaterThanOrEqual(8);
    expect(whites * wide).toBeLessThanOrEqual(width);
    // On the narrowest there is, an octave comes before a finger's width.
    expect(wide).toBeGreaterThanOrEqual(width < 360 ? 36 : 40);
  });
  it("puts what's needed under the hands, whatever there's room for", () => {
    for (const whites of [8, 10, 12, 15])
      for (const tune of tunes) {
        const all = rollOf(tune).steps.flatMap(({ pitches }) => pitches);
        const start = startFor(Math.min(...all), Math.max(...all), whites);
        const keys = keysFrom(start, whites).map(({ pitch }) => pitch);
        for (const pitch of all) expect(keys, `${tune.name} on ${whites}`).toContain(pitch);
      }
    for (const octave of [-2, -1, 0, 1]) {
      const keys = keysFrom(startFor(60 + octave * 12, 76 + octave * 12, 15), 15);
      expect(keys[0].pitch).toBeGreaterThanOrEqual(LOWEST);
      expect(keys[keys.length - 1].pitch).toBeLessThanOrEqual(HIGHEST);
      expect(isBlack(keys[0].pitch)).toBe(false);
    }
  });
  it("goes along the row in its own colour, and up and down from one to the other", () => {
    const keys = keysFrom(60, 8);
    expect(beside(keys, 64, "right")).toBe(65);
    expect(beside(keys, 63, "right")).toBe(66);
    expect(beside(keys, 60, "left")).toBeNull();
    expect(beside(keys, 64, "up")).toBe(63);
    expect(beside(keys, 66, "down")).toBe(65);
    expect(beside(keys, 66, "up")).toBeNull();
  });
  it("waits for the right one, and for all of a chord in any order", () => {
    let now = beginReading();
    const play = (pitch: number) => {
      const { reading, how } = read(now, steps, pitch);
      now = reading;
      return how;
    };
    expect(play(62)).toBe("wrong");
    expect(play(60)).toBe("right");
    expect(play(67)).toBe("part");
    expect(play(67)).toBe("again");
    expect(play(64)).toBe("right");
    expect(play(60)).toBe("right");
    expect(play(62)).toBe("done");
    expect(now).toMatchObject({ step: 4, clean: 3 });
    expect(shareOf(now, steps.length)).toBe(75);
    expect(shareOf({ ...now, clean: 199 }, 200)).toBe(99);
  });
  it("goes by whoever plays, and not by how long they looked for a key", () => {
    expect(paceBy(0.5, 0.5, 1, 0.6)).toBeCloseTo(0.54);
    expect(paceBy(0.5, 0.5, 2, 1)).toBeCloseTo(0.5);
    expect(paceBy(0.5, 0.5, 1, 30)).toBe(0.5);
    let pace = 0.5;
    for (let step = 0; step < 40; step++) pace = paceBy(pace, 0.5, 1, 0.26);
    expect(pace).toBeCloseTo(0.3);
  });
  it("by heart has one more each time, and forgives twice", () => {
    let now: Heart = beginHeart();
    const play = (...pitches: number[]) => pitches.map((pitch) => {
      const { heart, how } = recall(now, steps, pitch);
      now = heart;
      return how;
    }).at(-1);
    expect(now.long).toBe(FIRST);
    expect(play(60, 64, 67, 60)).toBe("round");
    expect(now).toMatchObject({ long: 4, best: 3, slips: 0 });
    // Wrong, and the same line again from its first note.
    expect(play(60, 61)).toBe("wrong");
    expect(now).toMatchObject({ long: 4, best: 3, slips: 1, reading: { step: 0 } });
    expect(play(60, 64, 67, 60, 62)).toBe("done");
    expect(now.best).toBe(4);
    now = beginHeart();
    for (let slip = 1; slip < SLIPS; slip++) expect(play(61)).toBe("wrong");
    expect(play(61)).toBe("over");
    expect(now.best).toBe(0);
  });
  it("can be done better than anybody has", () => {
    const { nan } = beginSave().players;
    for (const tune of tunes) {
      expect(nan.songs[`spinet/${tune.id}`]).toBeLessThanOrEqual(100);
      expect(nan.songs[`spinet/${tune.id}/heart`]).toBeLessThan(rollOf(tune).steps.length);
    }
  });
});
