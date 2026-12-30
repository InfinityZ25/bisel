/* Who's suspected, what speaks for it, and the order that has to be signed. */
import { Combobox, HoldButton, Button, cn, land, sound, type ComboboxOption } from "@bisel/react";
import { Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { count, percent, usePassing } from "./cases.js";
import { fewer, placeSuspect, supplierSuspect, toCome, verdictOn, without, type Suspect, type Verdict } from "./model/ask.js";
import { SCHOOL, suppliers, venues, wards } from "./model/place.js";
import { read, set, useStore } from "./store.js";

const options: ComboboxOption[] = [
  ...suppliers.map(({ name, what }, supplier) => ({ value: `s${supplier}`, label: name, detail: `Brings ${what}` })),
  ...venues.map(({ name, ward }, venue) => ({ value: `v${venue}`, label: name, detail: wards[ward].name })),
];
const suspectOf = (id: string) => (id.startsWith("s") ? supplierSuspect : placeSuspect)(Number(id.slice(1)));

/** What the figures come to. It's worked out from them, so it says the same of a place nobody has thought of. */
export function sayIt({ ill, illShare, wellShare, early, late }: Verdict): string {
  if (ill < 5) return "Too few of them had been there to say anything.";
  if (illShare < wellShare * 1.5) return "No more than anybody else. It isn’t this.";
  const steady = late - early < 28;
  if (illShare > 0.8) return steady ? "Nearly all of them, and it took them all about as long." : "Nearly all of them, but it took some hours and others days.";
  return `${steady ? "It took them about as long each, but t" : "T"}hat leaves ${percent(1 - illShare)} who were never there.`;
}

export function Evidence({ className }: { className?: string }) {
  const { people, all } = usePassing();
  const suspect = useStore((state) => state.suspect);
  const verdict = useMemo(() => (suspect ? verdictOn(suspect, people) : null), [suspect, people]);
  return (
    <section aria-label="Suspected" className={cn("flex min-w-0 flex-col gap-2.5", className)}>
      <div className="flex items-center gap-2.5">
        <h2 className="shrink-0 text-body font-semibold text-ink">Suspected</h2>
        <Combobox className="min-w-0 flex-1" size="sm" aria-label="Who or what is suspected" placeholder={suspect?.what === "places" ? suspect.name : "A place or a supplier"} options={options} value={suspect && suspect.what !== "places" ? suspect.id : null} onValueChange={(id) => set({ suspect: id ? suspectOf(id) : null })} clearable />
      </div>
      {suspect && verdict ? (
        <>
          <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-1.5 text-small">
            <Share name={all ? "Of the ill" : "Of those picked"} share={verdict.illShare} ill />
            <Share name="Of the well" share={verdict.wellShare} />
          </dl>
          <p className="text-small text-ink-2">
            {sayIt(verdict)}
            {verdict.ill >= 5 && <span className="text-ink-3"> Half of them fell ill {Math.round(verdict.early)} to {Math.round(verdict.late)} hours after.</span>}
          </p>
        </>
      ) : <p className="text-small text-pretty text-ink-3">Say where it might come from. It then compares how many of the ill had been there with how many of the 1,800 others who were asked and are well.</p>}
    </section>
  );
}
function Share({ name, share, ill = false }: { name: string; share: number; ill?: boolean }) {
  return (
    <>
      <dt className="text-ink-2">{name}</dt>
      <dd aria-hidden className="miasma-share" data-ill={ill || undefined}><span style={{ transform: `scaleX(${share.toFixed(4)})` }} /></dd>
      <dd className="w-9 text-end font-medium text-ink tabular-nums">{percent(share)}<span className="sr-only"> had been there</span></dd>
    </>
  );
}

const guests = ({ venues: list }: Suspect) => count(Math.round(list.reduce((sum, venue) => sum + venues[venue].people, 0) / 10) * 10);
/** What it takes from people who have done nothing. */
const costs = (suspect: Suspect) => (suspect.what === "supplier"
  ? `${suspect.venues.length} places stay open, and have to do without.`
  : `${suspect.venues.length === 1 ? "One place" : `${suspect.venues.length} places`} shut, and ${guests(suspect)} guests a day turned away.`);
const closed = (suspect: Suspect) => (suspect.what === "supplier" ? "delivers nothing more" : suspect.what === "place" ? "is closed" : "are closed");

/** What became of it. By the model, which knows what whoever signs can't. */
function outcome(signed: Suspect): [much: string, more: string] {
  const [spared, left] = [fewer(signed), toCome(without(signed))];
  if (spared < 1) return ["Nobody is spared", "It wasn’t there, and it goes on as before."];
  const lit = wards[left.indexOf(Math.max(...left))].name;
  const much = `${count(spared)} won’t fall ill`;
  if (spared < 400) return [much, "in the nine days to come. Most of it goes on."];
  return [much, `in the nine days to come. ${lit === wards[venues[SCHOOL].ward].name ? `${lit} stays lit: that’s the other one, and it goes from hand to hand.` : "But it goes on elsewhere."}`];
}

export function Paper({ className }: { className?: string }) {
  const suspect = useStore((state) => state.suspect);
  const signed = useStore((state) => state.signed);
  // Opening a signed order, or coming back to it, shouldn't stamp it again.
  const [written, setWritten] = useState<Suspect | null>(null);
  const fresh = signed !== null && written === signed;
  /** What the map showed before a hand was laid on the button. */
  const before = useRef<boolean | null>(null);
  const on = suspect;
  // One button makes way for the other, and whoever got there with the keyboard goes along.
  const paper = useRef<HTMLElement>(null);
  const along = useRef(false);
  const follow = () => void (along.current = paper.current!.contains(document.activeElement));
  useEffect(() => {
    if (along.current) paper.current!.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    along.current = false;
  }, [signed]);
  // As long as it's held the map says what's coming. Let go, and it says again what it did.
  const lay = () => {
    if (!read().suspect || read().signed) return;
    before.current = read().ahead;
    set({ ahead: true });
  };
  const leave = () => {
    if (before.current !== null && !read().signed) set({ ahead: before.current });
    before.current = null;
  };
  return (
    <section ref={paper} aria-label="Closure order" className={cn("miasma-paper relative flex min-w-0 flex-col gap-2 rounded-card px-4 py-3.5", className)}>
      <h2 className="text-body font-semibold text-ink">Closure order{signed && <span className="font-normal text-ink-3">, {signed.name}</span>}</h2>
      <div className="miasma-says" aria-live="polite">
        {signed ? (
          <>
            <p className="text-heading font-semibold text-ink">{outcome(signed)[0]}</p>
            <p className="text-small text-pretty text-ink-2">{outcome(signed)[1]}</p>
          </>
        ) : on ? (
          <p className="text-small text-pretty text-ink-2">From six this evening <strong className="font-semibold text-ink">{on.what === "places" ? `these ${on.name}` : on.name}</strong> {closed(on)} until somebody has been to look. <span className="text-ink-3">{costs(on)}</span></p>
        ) : <p className="text-small text-ink-3">It has no name on it yet.</p>}
      </div>
      <div className="mt-auto flex items-end gap-3 pt-1">
        <div data-fresh={fresh || undefined} className="miasma-line relative h-11 min-w-0 flex-1">{signed && <Signature key={signed.id} fresh={fresh} />}</div>
        {signed ? (
          <Button size="md" variant="secondary" icon={<Undo2 aria-hidden />} onClick={() => { follow(); set({ signed: null, ahead: true }); }}>Take it back</Button>
        ) : (
          <HoldButton tone="primary" duration={900} done="Signed" disabled={!suspect} onPointerDown={(event) => event.button === 0 && lay()} onPointerUp={leave} onPointerCancel={leave} onKeyDown={(event) => (event.key === " " || event.key === "Enter") && !event.repeat && lay()} onKeyUp={leave} onBlur={leave} onHold={() => { follow(); setWritten(suspect); set({ signed: suspect, ahead: true }); }}>Hold to sign</HoldButton>
        )}
      </div>
    </section>
  );
}

/** A name written down, and a stamp that comes down on it. */
function Signature({ fresh }: { fresh: boolean }) {
  const stamp = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!fresh) return;
    sound("slide", { from: stamp.current });
    const timer = setTimeout(() => land(stamp.current, 0.32), 640);
    return () => clearTimeout(timer);
  }, [fresh]);
  return (
    <>
      <svg aria-hidden viewBox="0 0 180 44" className="miasma-name absolute bottom-0.5 left-1 h-11 max-w-full text-ink" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 31c7-3 15-21 13-25-2-3-8 7-8 18 0 9 5 9 9 2 3-6 5-9 6-8 2 1-3 11 1 11 5 0 7-12 11-11 3 1-4 10 1 11 6 1 9-19 14-25 3-3 5-1 3 4-3 9-11 21-7 23 5 2 8-12 13-11 3 1-5 9 0 11 5 1 8-10 12-10 2 0-1 9 3 9 6 0 8-11 13-10 4 1-3 10 3 10 9 0 16-13 28-13 9 0 13 7 24 5 9-1 14-6 23-6" />
      </svg>
      <span ref={stamp} className="miasma-stamp absolute end-1 bottom-1 rounded-mark px-2 py-0.5 text-small font-semibold">Signed 18:00</span>
    </>
  );
}
