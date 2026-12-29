import { Button, Deck, formatAmount, type DeckWay } from "@bisel/react";
import { Bookmark, Heart, MessageCircle, X } from "lucide-react";
import { useState } from "react";

import { pictures } from "../parts/pictures.js";

const notes = ["Ash, steam-bent back", "Seats eight, or ten who like each other", "Brass, linen, a very long flex", "Cut to your window", "Oak, floor to ceiling", "Beech body, tuned iron", "Beech top, 90 mm thick", "Hand-cut, no glue showing", "Two winters under cover", "Quarter-sawn, waxed"];
const pieces = pictures.map((picture, at) => ({ ...picture, note: notes[at], price: [420, 2480, 310, 1900, 3900, 185, 1240, 640, 95, 72][at] }));

/** Take the top card and throw it. It hangs from where you hold it, leaves at your speed, and the next one rises as it goes. The buttons and the arrow keys do the same, and any of it can be undone. */
export function Catalogue() {
  const [kept, setKept] = useState<Record<string, DeckWay | null>>({});
  const [gone, setGone] = useState(0);
  const saved = Object.values(kept).filter((way) => way === "right").length;
  return (
    <Deck
      label="Pieces for the spring catalogue"
      className="w-72 max-w-full"
      items={pieces}
      itemName={(piece) => piece.name}
      value={gone}
      onValueChange={setGone}
      onThrow={(piece, way) => setKept((now) => ({ ...now, [piece.id]: way }))}
      onUndo={(piece) => setKept((now) => ({ ...now, [piece.id]: null }))}
      ways={{ left: { label: "Leave", icon: <X />, tone: "bad" }, up: { label: "Ask", icon: <MessageCircle />, tone: "accent" }, right: { label: "Keep", icon: <Heart />, tone: "good" } }}
      renderItem={({ name, note, price, about, Picture }) => (
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1"><Picture aria-label={about} /></div>
          <div className="flex items-end justify-between gap-3 bg-surface p-4">
            <div className="min-w-0"><p className="truncate text-title font-semibold">{name}</p><p className="truncate text-small text-ink-2">{note}</p></div>
            <p className="text-title font-semibold tabular-nums">${formatAmount(price).replace(".00", "")}</p>
          </div>
        </div>
      )}
      empty={<div className="grid justify-items-center gap-3"><p><span className="block text-heading font-semibold text-ink">{saved} kept</span>That was the last of them.</p><Button size="sm" onClick={() => { setKept({}); setGone(0); }}>Go through them again</Button></div>}
    />
  );
}

const claims = [
  { id: "1", says: "Oak floats.", right: true },
  { id: "2", says: "Balsa is a hardwood.", right: true },
  { id: "3", says: "Bamboo is a kind of tree.", right: false },
  { id: "4", says: "Wood burns hotter the wetter it is.", right: false },
  { id: "5", says: "A tree gets taller from its tip, not its foot.", right: true },
];

/** Two ways are enough for a yes and a no. Upwards it only gives a little. */
export function TrueOrFalse() {
  const [score, setScore] = useState<Record<string, boolean>>({});
  const right = Object.values(score).filter(Boolean).length;
  return (
    <Deck
      label="True or false"
      ratio="7 / 5"
      className="w-80 max-w-full"
      items={claims}
      itemName={(claim) => claim.says}
      onThrow={(claim, way) => setScore((now) => ({ ...now, [claim.id]: (way === "right") === claim.right }))}
      ways={{ left: { label: "False" }, right: { label: "True" } }}
      renderItem={(claim) => <p className="grid h-full place-content-center p-8 text-center text-heading font-semibold text-balance">{claim.says}</p>}
      empty={<p><span className="block text-heading font-semibold text-ink">{right} of {claims.length}</span>{right === claims.length ? "You’ve sawn a board or two." : "Ask a carpenter."}</p>}
    />
  );
}

const thousand = Array.from({ length: 1000 }, (_, at) => ({ id: String(at + 1), hue: (at * 47) % 360, lean: (at * 29) % 60 }));

/** A thousand cards, and never more than four of them on the page. */
export function AThousand() {
  return (
    <Deck
      label="Colour cards"
      ratio="1 / 1"
      className="w-64 max-w-full"
      items={thousand}
      itemName={(card) => `Colour ${card.id}`}
      ways={{ left: { label: "No" }, right: { label: "Yes", icon: <Bookmark />, tone: "accent" } }}
      renderItem={({ id, hue, lean }) => (
        <div className="flex h-full items-end p-5" style={{ background: `linear-gradient(${115 + lean}deg, oklch(0.8 0.11 ${hue}) 50%, oklch(0.62 0.13 ${hue + 24}) 50.2%)` }}>
          <span className="text-[3.5rem] leading-none font-semibold tracking-[-0.05em] text-[oklch(0.22_0.03_60)] tabular-nums">{id}</span>
        </div>
      )}
    />
  );
}
