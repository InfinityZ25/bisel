import { describe, expect, it } from "vitest";

import { chordOf, pitchOf, readLine, stepsOf } from "../site/samples/consola/music.js";
import { LANES, levels, mostOf, RIGHT, type Level } from "../site/samples/consola/plectrum.js";
import { begin } from "../site/samples/consola/save.js";
import { BAR, setOut, type Song } from "../site/samples/consola/songs.js";
import { songs } from "../site/samples/consola/songs/all.js";

const each = songs.map((song) => [song.name, song] as const);
/** How many there are in a second. Two at once are two. */
const thick = (song: Song, level: Level) => setOut(song, level).notes.length / setOut(song, level).long;
const highest = (what: string) => Math.max(...what.split("+").map(pitchOf));

describe("the songs of Plectrum", () => {
  it("are eight or more, each by its own name, and the calm ones first", () => {
    expect(songs.length).toBeGreaterThanOrEqual(8);
    expect(new Set(songs.map(({ id }) => id)).size).toBe(songs.length);
    expect(new Set(songs.map(({ name }) => name)).size).toBe(songs.length);
    const hard = songs.map(({ hard }) => hard);
    expect([...hard].sort()).toEqual(hard);
    expect(new Set(hard).size).toBe(3);
  });
  it.each(each)("%s is whole bars, and every hand has as many of them", (_, song) => {
    const wide = BAR * song.steps;
    for (const part of Object.values(song.parts)) for (const line of [part.lead, ...levels.map((level) => part[level])]) {
      expect(stepsOf(line)).toBe(part.chords.split("|").length * wide);
      expect(line.split("|").map(stepsOf)).toEqual(part.chords.split("|").map(() => wide));
    }
    for (const groove of [...Object.values(song.grooves), song.fill]) for (const line of Object.values(groove)) expect(line).toHaveLength(wide);
    const { long } = setOut(song, "medium");
    expect(long).toBeGreaterThan(55);
    expect(long).toBeLessThan(95);
  });
  it.each(each)("%s never asks for a note that isn't heard, nor for two on one string at once", (_, song) => {
    for (const level of levels) {
      const { notes, band, long } = setOut(song, level);
      const heard = new Set(band.filter(({ voice }) => voice === "lead").map(({ at }) => at.toFixed(4)));
      for (const { at } of notes) expect(heard).toContain(at.toFixed(4));
      for (const lane of LANES[level]) {
        const own = notes.filter((note) => note.lane === lane);
        // However late the first is struck and however early the next, it's never both of them.
        own.slice(1).forEach((note, index) => expect(note.at - own[index].at - own[index].long).toBeGreaterThan(RIGHT * 2));
      }
      expect(notes[notes.length - 1].at).toBeLessThan(long);
    }
  });
  it.each(each)("%s has every string there is, and none that there isn't", (_, song) => {
    for (const level of levels) expect([...new Set(setOut(song, level).notes.map(({ lane }) => lane))].sort()).toEqual(LANES[level]);
  });
  it.each(each)("%s has more to do on every string more", (_, song) => {
    expect(thick(song, "medium")).toBeGreaterThan(thick(song, "easy") * 1.2);
    expect(thick(song, "hard")).toBeGreaterThan(thick(song, "medium") * 1.15);
    // On three strings it's one at a time, and there's time to look for the next.
    const { notes } = setOut(song, "easy");
    notes.slice(1).forEach(({ at }, index) => expect(at - notes[index].at).toBeGreaterThan(0.38));
  });
  it.each(each)("%s goes up the strings where the tune goes up, and is in tune with the band", (_, song) => {
    const wide = BAR * song.steps;
    for (const level of levels) {
      let [along, moves] = [0, 0];
      for (const part of Object.values(song.parts)) {
        const lead = new Map(readLine(part.lead).map(({ at, what }) => [at, what]));
        const road = readLine(part[level]);
        road.slice(1).forEach(({ at, what }, index) => {
          const before = road[index];
          if (Math.floor(at / wide) !== Math.floor(before.at / wide)) return;
          moves++;
          if (Math.sign(highest(lead.get(at)!) - highest(lead.get(before.at)!)) * Math.sign(Number(what.at(-1)) - Number(before.what.at(-1))) >= 0) along++;
        });
      }
      expect(along / moves, level).toBeGreaterThan(0.9);
    }
    let [inside, beats] = [0, 0];
    for (const { lead, chords } of Object.values(song.parts)) for (const { at, what } of readLine(lead)) {
      if (at % song.steps) continue;
      const { root, notes } = chordOf(chords.split("|")[Math.floor(at / wide)]);
      beats++;
      if (what.split("+").every((note) => notes.includes((pitchOf(note) - root + 120) % 12))) inside++;
    }
    expect(inside / beats).toBeGreaterThan(0.7);
  });
  it("can each be done better than anybody has, on as many strings as they had", () => {
    const { players } = begin();
    for (const { songs: bests } of Object.values(players)) for (const [name, best] of Object.entries(bests)) {
      const [, id, level = "medium"] = /^plectrum\/(\w+)(?:\/(\w+))?$/.exec(name) ?? [];
      if (!id) continue;
      const song = songs.find((each) => each.id === id)!;
      const { notes, beat } = setOut(song, level as Level);
      expect(best, name).toBeLessThan(mostOf(notes, beat));
    }
  });
});
