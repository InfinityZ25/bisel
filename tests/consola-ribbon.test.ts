import { describe, expect, it } from "vitest";

import { friends, players } from "../site/samples/consola/people.js";
import { ACROSS, beside, isCapital, keyFor, nameOf, rowsFor } from "../site/samples/consola/ribbon/keys.js";
import { letterOf, levels, textOf, WIDE } from "../site/samples/consola/ribbon/letters.js";
import { aheadOf, begin, farOf, isFor, placeOf, rings, rivalOf, shareOf, speedOf, STAYS, strike, type Typing } from "../site/samples/consola/ribbon/typing.js";
import { begin as fresh } from "../site/samples/consola/save.js";

/** Types all of it, one key every so many milliseconds. */
const typed = (text: string, chars: string, every = 200, easy = false) => {
  let typing: Typing = begin();
  const went: string[] = [];
  [...chars].forEach((char, index) => {
    const next = strike(typing, text, char, 1000 + index * every, easy);
    typing = next.typing;
    went.push(next.how);
  });
  return { typing, went };
};

describe("the letters", () => {
  const all = levels.flatMap((level) => level.letters.map((lines) => ({ level, lines })));
  it("fit on the paper", () => {
    for (const { lines } of all) {
      expect(lines.length).toBeLessThanOrEqual(6);
      for (const line of lines) {
        expect(line.length, line).toBeLessThanOrEqual(WIDE);
        expect(line, line).toBe(line.trim());
      }
    }
  });
  it("have nothing in them that the typewriter hasn't", () => {
    const keys = new Set(rowsFor().flat());
    for (const { lines } of all) for (const char of textOf(lines)) expect(keys.has(keyFor(char)), `${char} in ${lines[0]}`).toBe(true);
  });
  it("take the keys each of them says it takes", () => {
    const [fridge, door, office] = levels.map(({ letters }) => letters.map(textOf));
    for (const text of fridge) expect(text).toMatch(/^[a-z\n ]+$/);
    for (const text of door) expect(text).toMatch(/^[a-zA-Z\n ,.]+$/);
    for (const text of office) for (const mark of [",", ".", "?", "’"]) expect(text).toContain(mark);
  });
  it("come round again, however many have gone before", () => {
    const [level] = levels;
    expect(letterOf(level, level.letters.length)).toBe(level.letters[0]);
    expect(letterOf(level, 401)).toBeDefined();
  });
  it("have somebody to go after who lives round here", () => {
    const known = friends.map(({ id }) => id);
    for (const { friends } of levels) for (const id of Object.keys(friends)) expect(known).toContain(id);
  });
});

describe("a key", () => {
  it("prints what it's for, and waits for the right one when it's wrong", () => {
    const { typing, went } = typed("cat", "cxxat");
    expect(went).toEqual(["right", "wrong", "wrong", "right", "done"]);
    // Two goes at the same letter are one that wasn't right the first time.
    expect(typing).toMatchObject({ at: 3, slipped: [1] });
    expect(shareOf(typing)).toBe(66);
  });
  it("does nothing once the letter is done", () => {
    const { typing } = typed("cat", "cat");
    expect(strike(typing, "cat", "s", 9000)).toEqual({ typing, how: "done" });
  });
  it("ends a line with a new one, or with the space that would have come", () => {
    expect(typed("a\nb", "a\nb").went).toEqual(["right", "return", "done"]);
    expect(typed("a\nb", "a b").went).toEqual(["right", "return", "done"]);
    // But a space isn't a new line.
    expect(isFor(" ", "\n")).toBe(false);
  });
  it("takes any of the apostrophes there are", () => {
    for (const char of ["'", "’", "‘"]) expect(isFor("’", char)).toBe(true);
  });
  it("wants a capital from two hands, and not from a finger", () => {
    expect(isFor("D", "d")).toBe(false);
    expect(isFor("D", "d", true)).toBe(true);
    // Somebody whose Caps Lock is on.
    expect(isFor("d", "D", true)).toBe(true);
    expect(isFor("D", "f", true)).toBe(false);
  });
});

describe("how quick it was", () => {
  it("counts from the first key, five keys to a word", () => {
    // Sixty keys after the first, five of them in every second.
    const text = "a".repeat(61);
    expect(speedOf(typed(text, text).typing)).toBe(60);
    expect(speedOf(begin())).toBe(0);
    expect(speedOf(typed(text, "a").typing)).toBe(0);
  });
  it("waits for whoever has to answer the door", () => {
    const first = strike(begin(), "cats", "c", 1000).typing;
    expect(strike(first, "cats", "a", 600_000).typing.seconds).toBe(STAYS);
    // And a clock that goes backwards takes nothing away.
    expect(strike(first, "cats", "a", 400).typing.seconds).toBe(0);
  });
  it("only says that all of it was right when all of it was", () => {
    const text = "a".repeat(400);
    expect(shareOf(typed(text, `b${text}`).typing)).toBe(99);
    expect(shareOf(typed(text, text).typing)).toBe(100);
  });
  it("puts somebody else as far along as they'd be", () => {
    // They'd have the first key down when you have.
    expect(farOf(60, 0, 101)).toBeCloseTo(1 / 101);
    expect(farOf(60, 10, 101)).toBeCloseTo(51 / 101);
    expect(farOf(60, 1000, 101)).toBe(1);
    // As quick as they are is as far as they are.
    const text = "a".repeat(101);
    const { typing } = typed(text, text.slice(0, 51));
    expect(farOf(speedOf(typing), typing.seconds, text.length)).toBeCloseTo(typing.at / text.length);
  });
});

describe("who was done first", () => {
  const text = "a".repeat(61);
  // Sixty keys after the first, in twelve seconds.
  const { typing } = typed(text, text);
  it("is whoever types, by as many letters as the other still has to go", () => {
    expect(aheadOf(typing, 30)).toBe(30);
    expect(aheadOf(typing, 0)).toBe(60);
  });
  it("is the other, though they stop at the end", () => {
    expect(farOf(90, typing.seconds, text.length)).toBe(1);
    expect(aheadOf(typing, 90)).toBe(-30);
    expect(aheadOf(typing, 65)).toBeLessThan(0);
  });
  it("is neither when they were as quick", () => {
    expect(aheadOf(typing, 60)).toBe(0);
  });
});

describe("the paper", () => {
  const text = "one two three\nfour\nfive";
  it("knows which line it's on, and how far along", () => {
    expect(placeOf(text, 0)).toEqual({ line: 0, along: 0 });
    expect(placeOf(text, 13)).toEqual({ line: 0, along: 13 });
    expect(placeOf(text, 14)).toEqual({ line: 1, along: 0 });
    expect(placeOf(text, text.length)).toEqual({ line: 2, along: 4 });
  });
  it("rings once for each line that's long enough", () => {
    const rung = Array.from(text, (_, at) => at).filter((at) => rings(text, at));
    expect(rung).toEqual([7]);
    for (const { letters } of levels) for (const lines of letters) {
      const all = textOf(lines);
      const count = Array.from(all, (_, at) => rings(all, at)).filter(Boolean).length;
      expect(count).toBe(lines.filter((line) => line.length >= 12).length);
    }
  });
});

describe("who there is to go after", () => {
  it("is whoever is next quicker than you've ever been", () => {
    const others = { bea: 24, olu: 33, nan: 62 };
    expect(rivalOf("vera", 0, others)).toEqual({ id: "bea", pace: 24 });
    expect(rivalOf("vera", 24, others)).toEqual({ id: "olu", pace: 33 });
    expect(rivalOf("vera", 40, others)).toEqual({ id: "nan", pace: 62 });
  });
  it("is yourself, past all of them", () => {
    expect(rivalOf("nan", 62, { bea: 24, nan: 62 })).toEqual({ id: "nan", pace: 62 });
  });
  it("is somebody slow to begin with, and Nan in the end, for everybody who hasn't typed here", () => {
    const save = fresh();
    for (const level of levels) {
      const others = { ...level.friends, ...Object.fromEntries(players.map(({ id }) => [id, save.players[id].songs[`ribbon/${level.id}`] ?? 0])) };
      expect(rivalOf("vera", 0, others).pace).toBeLessThan(25);
      expect(rivalOf("vera", 48, others).id).toBe("nan");
    }
  });
});

describe("the keys", () => {
  const laid = (rows: readonly string[]) => {
    const codes = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row) => [...row].map((letter) => `Key${letter}`));
    codes[0].push("BracketLeft");
    codes[1].push("Semicolon", "Quote");
    codes[2].push("Comma", "Period", "Slash");
    const map = new Map(codes.flatMap((row, index) => row.map((code, at) => [code, rows[index][at]] as const)));
    return rowsFor((code) => map.get(code));
  };
  const alphabet = [..."abcdefghijklmnopqrstuvwxyz"];
  it("are an English typewriter's when nobody says otherwise", () => {
    expect(rowsFor().map((row) => row.join(""))).toEqual(["qwertyuiop", "asdfghjkl’", "zxcvbnm,.?", " "]);
  });
  it.each([
    ["QWERTZ", ["qwertzuiopü", "asdfghjklöä", "yxcvbnm,.-"], "qwertzuiop"],
    ["AZERTY", ["azertyuiop^", "qsdfghjklmù", "wxcvbn,;:!"], "azertyuiop"],
    ["Dvorak", ["',.pyfgcrl/", "aoeuidhtns-", ";qjkxbmwvz"], "pyfgcrl"],
    ["Colemak", ["qwfpgjluy;[", "arstdhneio'", "zxcvbkm,./"], "qwfpgjluy"],
  ])("are laid out as they are under the hands, on %s", (_, rows, first) => {
    const own = laid(rows);
    expect(own[0].join("")).toContain(first);
    expect(own.flat().filter((key) => /[a-z]/.test(key)).sort()).toEqual(alphabet);
    for (const mark of [",", ".", "?", "’", " "]) expect(own.flat()).toContain(mark);
    for (const row of own) expect(row.length).toBeLessThanOrEqual(ACROSS);
    expect(own).toHaveLength(4);
  });
  it("are an English one's where the letters aren't these", () => {
    expect(laid(["йцукенгшщзх", "фывапролджэ", "ячсмитьбю."])).toEqual(rowsFor());
  });
  it("each have a name, and a capital is on the same one", () => {
    expect(keyFor("D")).toBe("d");
    expect(keyFor("\n")).toBe(" ");
    expect(isCapital("D")).toBe(true);
    for (const char of ["d", ",", "’", " ", "\n"]) expect(isCapital(char)).toBe(false);
    for (const key of rowsFor().flat()) expect(nameOf(key)).toMatch(/^[A-Z]/);
  });
  it("are walked over by the light without getting lost", () => {
    const rows = rowsFor();
    expect(beside(rows, "f", "left")).toBe("d");
    expect(beside(rows, "f", "up")).toBe("r");
    expect(beside(rows, "f", "down")).toBe("v");
    expect(beside(rows, "v", "up")).toBe("f");
    expect(beside(rows, "b", "down")).toBe(" ");
    expect(rows[2]).toContain(beside(rows, " ", "up"));
    expect(beside(rows, "q", "left")).toBeNull();
    expect(beside(rows, "p", "right")).toBeNull();
    expect(beside(rows, "t", "up")).toBeNull();
    expect(beside(rows, " ", "down")).toBeNull();
    // From any of them there's a way to all the others.
    const seen = new Set(["q"]);
    for (const key of seen) for (const way of ["left", "right", "up", "down"] as const) {
      const next = beside(rows, key, way);
      if (next) seen.add(next);
    }
    expect(seen.size).toBe(rows.flat().length);
  });
});
