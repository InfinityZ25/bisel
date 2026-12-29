import { Button, ConfirmDialog, Dialog, IconButton, Segmented, cn } from "@bisel/react";
import { Gem, Play, Trash2 } from "lucide-react";
import { useState } from "react";

import { Key } from "../parts.js";
import FeelSettings from "../settings.js";
import type { Game } from "./game.js";
import { bookIn, getPlace, places, useBook, type Place } from "./saved.js";
import type { By } from "./state.js";
import { since, whereabouts } from "./where.js";

/* She waits, and everything's put away. A file of its own, so that it only comes when somebody asks for it. */

type Page = "saved" | "buttons" | "feel";
/** What each thing in your hands is for. What nobody has yet is in here too: it's something to look forward to. */
const buttons: Record<By, readonly (readonly [press: string, does: string])[]> = {
  pad: [["Left stick", "Go that way"], ["A", "What the big button says"], ["Right stick", "Point the blaster, and it shoots"], ["Right stick and A", "Off that way, with jets"], ["B or LT", "Off the way you’re going, with jets"], ["L and R", "Something else for the blaster"], ["X", "Show me"], ["Menu", "Stop for a while"]],
  keys: [["Arrows, or W A S D", "Go that way"], ["Space", "What the big button says"], ["Mouse", "Point the blaster. Hold it down to shoot"], ["F", "Shoot whoever’s nearest"], ["Shift, or right click", "Off that way, with jets"], ["Q and E", "Something else for the blaster"], ["P", "Stop for a while"]],
  touch: [["The stick", "Go that way"], ["The big button", "Whatever it says"], ["Touch the picture", "Walk there, or shoot there"], ["Press again in the air", "Off that way, with jets"]],
};

/** With what's printed on the one in their hands in place of the letters. */
const Pressed = ({ children }: { children: string }) => children.split(/\b(LT|[ABXLR])\b/).map((part, index) => (index % 2 ? <Key key={index} pad={part} /> : part));

export default function Menu({ game, by, open, onClose }: { game: Game; by: By; open: boolean; onClose: () => void }) {
  const [page, setPage] = useState<Page>("saved");
  const [asks, setAsks] = useState<Place | null>(null);
  const mine = useBook();
  const now = Date.now();
  const at = getPlace();
  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        dismissible
        sheet
        title="She’ll wait for you."
        description={mine.saved ? "Everything you have is saved, and it’s there when you come back." : "Everything you have is saved as you go."}
        actions={<Button data-autofocus="" data-first="" variant="primary" icon={<Play aria-hidden />} onClick={onClose}>Go on</Button>}
      >
        <div className="grid gap-4">
          <Segmented label="What to look at" full value={page} onValueChange={setPage} options={[{ value: "saved", label: "Saved" }, { value: "buttons", label: "Buttons" }, { value: "feel", label: "Feel" }]} />
          {page === "saved" && (
            <ul className="grid gap-2">
              {places.map((place) => {
                const book = place === at ? mine : bookIn(place);
                const used = book.saved > 0 || book.trips > 0 || book.chapter !== null;
                return (
                  <li key={place} className="aboard-place">
                    <button type="button" aria-pressed={place === at} className={cn("focus-ring press raised")} onClick={() => (game.usePlace(place), onClose())}>
                      <b aria-hidden>{place}</b>
                      <span><strong><span className="sr-only">Place {place}. </span>{used ? whereabouts(book) : "Nobody yet"}</strong><small>{used ? [place === at ? "Playing now" : book.saved > 0 && since(book.saved, now), book.known > 1 && `${book.known} worlds`].filter(Boolean).join(" · ") : "A new trip, from the beginning"}</small></span>
                      {used && <span className="aboard-place-has"><Gem aria-hidden />{book.crystals}<span className="sr-only"> crystals</span></span>}
                    </button>
                    {used && <IconButton label={`Empty place ${place}`} variant="ghost" onClick={() => setAsks(place)} className="[&_svg]:size-4.5"><Trash2 aria-hidden /></IconButton>}
                  </li>
                );
              })}
            </ul>
          )}
          {page === "buttons" && (
            <dl className="aboard-buttons">
              {buttons[by].map(([press, does]) => <div key={press}><dt>{by === "pad" ? <Pressed>{press}</Pressed> : press}</dt><dd>{does}</dd></div>)}
            </dl>
          )}
          {page === "feel" && <FeelSettings />}
        </div>
      </Dialog>
      <ConfirmDialog open={asks !== null} onClose={() => setAsks(null)} tone="danger" title={`Empty place ${asks ?? ""}?`} description="All the crystals, worlds and friends in it are gone then." confirmLabel="Empty it" cancelLabel="Keep it" onConfirm={() => game.empty(asks!)} />
    </>
  );
}
