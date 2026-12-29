import type { FlameColumns } from "@bisel/react";

import { once, seeded } from "./random.js";

const kinds = { start: "Start-up", library: "Views", diary: "Diary", dates: "Dates", layout: "Layout", paint: "Painting" };

/** What an invented diary does in the half second it takes to open, call by call: some seventy thousand of them, in milliseconds. */
export const opening = once((): FlameColumns => {
  const random = seeded(48_611);
  const known = new Map<string, number>();
  const [names, kindOf]: [string[], string[]] = [[], []];
  const [name, start, length, depth]: [number[], number[], number[], number[]] = [[], [], [], []];
  let [now, level] = [0, 0];
  /** For so long by itself, a little more or less, before what it calls and after it. */
  const call = (called: string, kind: keyof typeof kinds, own: number, inside?: () => void) => {
    let index = known.get(called);
    if (index === undefined) {
      known.set(called, (index = names.length));
      names.push(called);
      kindOf.push(kinds[kind]);
    }
    const at = name.length;
    name.push(index);
    start.push(now);
    length.push(0);
    depth.push(level);
    level += 1;
    const spent = own * (0.6 + random() * 0.8);
    now += inside ? spent * 0.45 : spent;
    inside?.();
    if (inside) now += spent * 0.55;
    level -= 1;
    length[at] = now - start[at];
  };
  const times = (count: number, each: (index: number) => void) => {
    for (let index = 0; index < count; index += 1) each(index);
  };
  const rest = (long: number) => (now += long * (0.7 + random() * 0.6));

  // The one to find: a date is read out of its text again each time somebody asks.
  const readDate = () => call("readDate", "dates", 0.0032, () => call("matchPattern", "dates", 0.0052));
  const formatTime = () => call("formatTime", "dates", 0.0018, () => {
    readDate();
    call("twoDigits", "dates", 0.0009);
  });
  const isSameDay = () => call("isSameDay", "dates", 0.0012, () => {
    readDate();
    readDate();
  });
  const make = (inside?: () => void) => call("createElement", "library", 0.0016, inside);
  const entry = () => call("Entry", "diary", 0.006, () => {
    make();
    formatTime();
    formatTime();
    if (random() < 0.4) call("shorten", "diary", 0.003);
    make();
  });
  const day = (entries: number) => call("Day", "diary", 0.008, () => {
    times(7, isSameDay);
    make();
    times(entries, entry);
  });
  const month = (busy: number) => call("Month", "diary", 0.05, () =>
    times(5, () => call("Week", "diary", 0.012, () => times(7, (index) => day(index > 4 ? Math.floor(random() * 2) : Math.floor(random() * busy))))));
  const update = (inside: () => void) => call("flushWork", "library", 0.12, () => call("renderRoot", "library", 0.09, () => call("performWork", "library", 0.06, inside)));
  const compare = (count: number) => call("reconcile", "library", 0.05, () => times(count, () => call("diffProps", "library", 0.0021, random() < 0.3 ? () => call("isEqual", "library", 0.0014) : undefined)));

  call("start", "start", 0.6, () => {
    times(46, (index) => call(`module ${String(index + 1).padStart(2, "0")}`, "start", 0.5 + 5 * random() ** 5, () => times(Math.floor(random() * 4), () => call("defineRoutes", "start", 0.05))));
    call("readSettings", "start", 0.7, () => call("parse", "start", 1.6));
  });
  rest(6);
  call("onMessage", "diary", 0.3, () => {
    call("parse", "start", 21);
    call("sortEntries", "diary", 1.4, () => times(2600, () => call("compareEntries", "diary", 0.0011, () => {
      readDate();
      readDate();
    })));
    call("groupByDay", "diary", 1.1, () => times(1300, isSameDay));
  });
  rest(3);
  call("openDiary", "diary", 0.4, () => {
    update(() => {
      call("App", "diary", 0.08, () => {
        call("Toolbar", "diary", 0.05, () => times(14, () => make()));
        call("Year", "diary", 0.2, () => times(12, (index) => month([3, 4, 5, 4, 6, 7, 3, 2, 6, 7, 5, 4][index])));
      });
      compare(1700);
    });
    call("commit", "library", 0.4, () => times(1500, () => call("appendChild", "library", 0.004)));
  });
  call("layout", "layout", 2.6, () => times(12, () => call("layoutMonth", "layout", 0.6, () => {
    times(35, () => call("layoutBlock", "layout", 0.06, () => times(3, () => call("measureText", "layout", 0.021))));
  })));
  call("paint", "paint", 1.2, () => times(60, () => call("rasterTile", "paint", 0.55)));
  rest(9);
  // Then it finds out how wide it is, and does nearly all of it again.
  call("onResize", "diary", 0.1, () => {
    call("fitColumns", "diary", 0.5, () => times(35, () => call("offsetWidth", "layout", 0.03, () => call("layoutBlock", "layout", 0.32, () => times(4, () => call("measureText", "layout", 0.03))))));
    update(() => {
      call("Year", "diary", 0.2, () => times(12, (index) => month([3, 4, 5, 4, 6, 7, 3, 2, 6, 7, 5, 4][index])));
      compare(1700);
    });
  });
  call("layout", "layout", 1.9, () => times(12, () => call("layoutMonth", "layout", 0.4, () => times(35, () => call("layoutBlock", "layout", 0.05, () => times(2, () => call("measureText", "layout", 0.018)))))));
  call("paint", "paint", 1, () => times(60, () => call("rasterTile", "paint", 0.42)));
  return { names, kinds: kindOf, name, start, length, depth };
});
