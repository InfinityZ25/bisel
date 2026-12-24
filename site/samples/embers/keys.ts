/* Everything there is to do, without a hand on the mouse. */
import { useEffect } from "react";

import { openBook, type Page } from "./book-state.js";
import { catchUp, endTurn, getState, undo } from "./store.js";

const pages: Record<string, Page> = { d: "deck", m: "map", a: "almanac", "?": "keys" };

/** The nth card of the hand comes up, and once it is, it's played. Elsewhere it's the nth thing on offer. */
function pick(at: number) {
  const card = document.querySelectorAll<HTMLElement>("[data-card] button")[at];
  if (card) {
    if (document.activeElement === card) card.click();
    else card.focus({ preventScroll: true });
    return;
  }
  const choice = document.querySelectorAll<HTMLElement>("[data-choice], .embers-stop-open")[at];
  if (!choice) return;
  // The first press says which, for whoever isn't sure how they're counted.
  if (document.activeElement === choice) choice.click();
  else choice.focus();
}

export function useKeys() {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const { target } = event;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (document.querySelector("dialog[open]")) return;
      const { run, busy, shown } = getState();
      const key = event.key.toLowerCase();
      // While somebody is being asked who it's for, the arrows go from one to the next.
      if (/^arrow/.test(key) && target instanceof HTMLElement && target.matches("[data-target][role=button]")) {
        const all = [...document.querySelectorAll<HTMLElement>("[data-target][role=button]")];
        const to = all[all.indexOf(target) + (key === "arrowright" || key === "arrowdown" ? 1 : -1)];
        to?.focus({ preventScroll: true });
        event.preventDefault();
        return;
      }
      if (/^[1-9]$/.test(key)) {
        if (busy) catchUp();
        pick(Number(key) - 1);
      } else if (!run) return;
      else if (key === "e" && shown?.place.at === "fight") endTurn();
      else if (key === "z" || key === "u") undo();
      else if (pages[key]) openBook(pages[key]);
      else return;
      event.preventDefault();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);
}
