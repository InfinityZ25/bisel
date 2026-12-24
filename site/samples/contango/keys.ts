import { useEffect } from "react";

import { askTicket } from "./board.js";
import { cancel, out } from "./deal.js";
import { reveal } from "./dock-bar.js";
import { goPanel } from "./dock.js";
import { floor } from "./floor.js";
import { intervals } from "./model/feed.js";
import { boardNow, get, goDesk, set, setSlot } from "./store.js";
import { faster } from "./strip.js";
import { goBy } from "./watch.js";

/** Every key there is, by what it's for. The sheet that lists them is made of this too. */
export const sheet: { name: string; keys: [keys: string, does: string][] }[] = [
  { name: "Anything", keys: [["⌘ K", "Type what you want: a name, a time, an order"], ["?", "This sheet"], ["⇧ 1 to 9", "Another desk"]] },
  { name: "The market", keys: [["Space", "Stop it, or let it go on"], ["[ and ]", "Slower, faster"], [", and .", "A minute back, a minute on"], ["N", "Back to now"]] },
  { name: "What you’re looking at", keys: [["J and K", "Down and up the watchlist, as it stands"], ["1 to 6", "How long a bar is"], ["Esc", "From the chart back to the map or the list it came from"]] },
  { name: "From place to place", keys: [["F6", "The next panel, with ⇧ the one before"], ["Tab", "Into a panel, and through it"], ["← and →", "On a panel’s bar: its names, fold it, move it"]] },
  { name: "Orders", keys: [["B and S", "A ticket to buy, or to sell"], ["⇧ X", "Out of this one, now"], ["⇧ C", "Take back what’s waiting here"]] },
  { name: "In the ladder", keys: [["↑ and ↓", "From price to price"], ["← and →", "Back in time there, and on again"], ["B and S", "Wait there to buy, or to sell"], ["Delete", "Take it back"], ["Home", "To the price"]] },
];

const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export function useKeys() {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
      const { key, shiftKey } = event;
      const { focus: code, desks, letters, back } = get();
      if (key === "F6") {
        event.preventDefault();
        return goPanel(shiftKey ? -1 : 1);
      }
      if (typing(event.target)) return;
      if (key === "Escape" && back) {
        event.preventDefault();
        return reveal(back);
      }
      // Off, they're nobody's: whoever dictates to their machine would sell something with half a sentence.
      if (!letters) return;
      const act: Record<string, () => void> = {
        // A button that has the keys keeps its own.
        " ": () => floor.run(!get().running),
        "[": () => faster(-1), "]": () => faster(1),
        ",": () => floor.look((get().looking ?? floor.market.clock) - 60), ".": () => floor.look((get().looking ?? floor.market.clock) + 60),
        n: () => floor.look(null),
        j: () => goBy(1), k: () => goBy(-1),
        b: () => ticket(1), s: () => ticket(-1),
        "?": () => set({ open: "keys" }),
      };
      if (shiftKey && event.code.startsWith("Digit")) {
        const name = Object.keys(desks)[Number(event.code.slice(5)) - 1];
        if (name) act[key] = () => goDesk(name);
      } else if (shiftKey && key === "X") act.X = () => out(code);
      else if (shiftKey && key === "C") act.C = () => get().account.orders.filter((order) => order.code === code && !order.closing).forEach(({ id }) => cancel(id));
      else if (intervals[Number(key) - 1]) act[key] = () => setSlot(boardNow(get()).active, { interval: intervals[Number(key) - 1] });
      const does = act[key];
      if (!does || (key === " " && (event.target as Element).closest?.("button, a, [role=tab], [role=slider], [role=switch]"))) return;
      event.preventDefault();
      does();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);
}
export function ticket(side: 1 | -1) {
  set((now) => ({ draft: { ...now.draft, side, stop: undefined, target: undefined } }));
  reveal("ticket");
  // It may have to be put on the desk first.
  setTimeout(askTicket, 40);
}
