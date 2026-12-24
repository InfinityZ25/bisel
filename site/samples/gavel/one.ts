/* There's one of you, so there's one window you're sitting in. The browser keeps the chair, and gives it back when the window goes. */
import { useEffect, useState } from "react";

import { KEY } from "./house.js";

type Where = "asking" | "here" | "elsewhere";
let release: (() => void) | null = null;
let leaving: ReturnType<typeof setTimeout> | undefined;
let again: ReturnType<typeof setTimeout> | undefined;
let robbed: () => void = () => {};

/** Sits down, unless somebody has the chair. With `steal` they're asked to get up. A page that's only just gone may be in it still: that's worth a second look. */
function ask(tell: (where: Where) => void, steal: boolean, looks = 2) {
  const { locks } = navigator;
  clearTimeout(leaving);
  clearTimeout(again);
  robbed = () => tell("elsewhere");
  // Without it, or still sitting there from a moment ago.
  if (!locks || release) return tell("here");
  locks.request(KEY, steal ? { steal } : { ifAvailable: true }, (lock) => {
    if (!lock) {
      if (looks === 1) return tell("elsewhere");
      again = setTimeout(() => ask(tell, false, looks - 1), 300);
      return;
    }
    tell("here");
    return new Promise<void>((done) => { release = () => ((release = null), done()); });
  }).catch(() => ((release = null), robbed()));
}

export function useSeat(always: boolean): [where: Where, take: () => void] {
  const [where, setWhere] = useState<Where>(always ? "here" : "asking");
  useEffect(() => {
    if (always) return;
    ask(setWhere, false);
    return () => {
      robbed = () => {};
      clearTimeout(again);
      leaving = setTimeout(() => release?.(), 250);
    };
  }, [always]);
  return [where, () => ask(setWhere, true)];
}
