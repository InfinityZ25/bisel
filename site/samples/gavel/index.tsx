/* Gavel: an auction house, live. A desk with the next sale on it, a catalogue, a shelf, a ledger, and the room where it happens. */
import { BiselProvider, IconButton, Popover, SoundToggle, TabBar, TabLinks, getSoundKit, setSoundKit, useSettings, type Place } from "@bisel/react";
import { Armchair, BookOpen, Library, ReceiptText, Settings2 } from "lucide-react";
import { Suspense, lazy, useEffect, useState, type ComponentType, type ReactNode } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { Desk } from "./desk.js";
import css from "./gavel.css?inline";
import { coming, type House } from "./house.js";
import { getAt, getHouse, go, hrefOf, useAt, useHouse, type PlaceId } from "./keep.js";
import { paints } from "./light.js";
import { pounds } from "./money.js";
import type { Pace } from "./sale.js";
import { fetchThing, fetchThings } from "./still.js";

/** Comes with its place, or before it, and once it's here it's drawn at once: `lazy` alone would show nothing for a moment even then. */
function later<Props extends object>(load: () => Promise<{ default: ComponentType<Props> }>) {
  let here: ComponentType<Props> | undefined;
  const fetch = () => load().then((made) => ((here = made.default), made));
  const Waiting = lazy(fetch) as unknown as ComponentType<Props>;
  function Place(props: Props) {
    const [Shown] = useState(() => here ?? Waiting);
    return <Shown {...props} />;
  }
  return Object.assign(Place, { fetch });
}
const Catalogue = later(() => import("./catalogue.js"));
const Room = later(() => import("./room.js"));
const Shelf = later<{ house: House }>(() => import("./shelf.js"));
const Ledger = later<{ house: House }>(() => import("./ledger.js"));
const BillView = later<{ house: House }>(() => import("./bill.js"));
const Choices = later(() => import("./settings.js"));
const Heard = later<object>(() => import("./heard.js"));
/** The room first: it's where most people are going. */
const all = [Room, Catalogue, BillView, Shelf, Ledger, Choices, Heard];

const places: (Place & { id: PlaceId })[] = [
  { id: "desk", label: "Next sale", icon: <Armchair aria-hidden />, href: hrefOf("desk") },
  { id: "catalogue", label: "Catalogue", icon: <BookOpen aria-hidden />, href: hrefOf("catalogue") },
  { id: "shelf", label: "Your shelf", icon: <Library aria-hidden />, href: hrefOf("shelf") },
  { id: "ledger", label: "Ledger", icon: <ReceiptText aria-hidden />, href: hrefOf("ledger") },
];

export default function Gavel() {
  return (
    <SampleFrame slug="gavel" app>
      <English><App /></English>
    </SampleFrame>
  );
}
/** It's written in one language, so its amounts and dates are too. */
function English({ children }: { children: ReactNode }) {
  const { Link } = useSettings();
  return <BiselProvider locale="en-GB" link={Link}>{children}</BiselProvider>;
}

function App() {
  const house = useHouse();
  const { place, detail } = useAt();
  const inRoom = place === "room";
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const before = getSoundKit();
    // What's about to be looked at doesn't wait for the place it's looked at in.
    void fetchThing(getAt().detail === "sold" ? "crown" : coming(getHouse()).entries[0].lot);
    setSoundKit("wood");
    // The rest of it, once nobody is waiting for anything.
    const wait = setTimeout(() => {
      [...all.map(({ fetch }) => fetch), fetchThings, () => import("./knock.js")].forEach((fetch) => void fetch());
      setSettled(true);
    }, 1200);
    return () => (setSoundKit(before), clearTimeout(wait));
  }, []);
  return (
    <div className="gavel" data-screen data-place={place}>
      <style dangerouslySetInnerHTML={{ __html: paints + css }} />
      <Suspense>{settled && <Heard />}</Suspense>
      {inRoom ? (
        <Suspense fallback={<Soon />}><Room key={detail} detail={detail} settings={<Settings pace={house.pace} waits />} /></Suspense>
      ) : (
        <>
          <section aria-label="Gavel" className="gavel-top">
            <span className="gavel-name"><Mark />Gavel</span>
            <TabLinks label="Gavel" className="gavel-tabs" current={hrefOf(place === "bill" ? "ledger" : place)} items={places.map(({ href, label }) => ({ href: href!, label }))} />
            <span className="ms-auto flex items-center gap-1">
              <span className="me-2 text-body tabular-nums"><span className="text-ink-3">Purse </span><b className="font-semibold">{pounds(house.purse)}</b></span>
              <SoundToggle variant="ghost" />
              <Settings pace={house.pace} />
            </span>
          </section>
          <main id="bisel-main" tabIndex={-1} className="gavel-main" key={place}>
            <Suspense fallback={<Soon />}>
              {place === "desk" && <Desk house={house} />}
              {place === "catalogue" && <Catalogue house={house} at={detail} />}
              {place === "shelf" && <Shelf house={house} />}
              {place === "ledger" && <Ledger house={house} />}
              {place === "bill" && <BillView house={house} />}
            </Suspense>
          </main>
          <TabBar label="Gavel" variant="bar" places={places} value={place === "bill" ? "ledger" : place} onValueChange={(id) => go(id as PlaceId)} className="gavel-bar" />
        </>
      )}
    </div>
  );
}

/** A slow line shows it, a quick one never gets that far. */
const Soon = () => <p role="status" className="gavel-soon">One moment. It’s on the top shelf.</p>;

const Mark = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5 text-accent-ink"><g transform="rotate(-38 12 12)" fill="currentColor"><rect x="4.5" y="2" width="15" height="8.5" rx="1.6" /><rect x="10.6" y="9" width="2.8" height="14" rx="1.4" /></g></svg>
);

function Settings({ pace, waits }: { pace: Pace; /** There's a sale behind it, and it stands still. */ waits?: boolean }) {
  return (
    <Popover label="Settings" align="end" className="w-80" trigger={<IconButton label="Settings"><Settings2 aria-hidden /></IconButton>}>
      <Suspense><Choices pace={pace} waits={waits} /></Suspense>
    </Popover>
  );
}
