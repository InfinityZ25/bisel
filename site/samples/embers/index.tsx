/* Embers: nine nights, one coal, and the cards to keep it lit. */
import { ConfirmDialog, Soundscape } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { useBook, type Page } from "./book-state.js";
import cards from "./css/card.css?inline";
import room from "./css/room.css?inline";
import { useKeys } from "./keys.js";
import { askForParts, useParts } from "./parts.js";
import { Room, lightOf } from "./room.js";
import { posed, quickly } from "./sent.js";
import { goHome, pose, useEmbers, wakeUp, type State } from "./store.js";
import TitleView from "./title-view.js";

export default function Embers() {
  return (
    <SampleFrame slug="embers" app>
      <style dangerouslySetInnerHTML={{ __html: room + cards }} />
      <Soundscape kit="wood" volume={0.5} haptics />
      <Game />
    </SampleFrame>
  );
}

function Where({ state }: { state: State }) {
  const { run, shown, ready } = state;
  const { Fight, Way, Places, Ending } = useParts();
  if (!ready) return null;
  const at = shown?.place;
  const part = !run || !shown || !at ? <TitleView state={state} />
    : at.at === "fight" ? Fight && <Fight state={state} run={run} shown={shown} fight={at.fight} />
      : at.at === "way" ? Way && <Way run={shown} />
        : at.at === "over" ? Ending && <Ending run={shown} won={at.won} />
          : Places && <Places run={shown} />;
  return <>{part}<Arrival there={!!part} where={shown ? `${shown.place.at} ${shown.path.length}` : "door"} /></>;
}

/** Whatever had the focus is gone with the place it was in: it goes to what the new one is called. */
function Arrival({ where, there }: { where: string; there: boolean }) {
  const first = useRef(true);
  useEffect(() => {
    if (!there) return;
    const began = first.current;
    first.current = false;
    if (began || (document.activeElement && document.activeElement !== document.body)) return;
    const main = document.getElementById("bisel-main");
    const to = main?.querySelector<HTMLElement>("h1, h2") ?? main;
    if (!to) return;
    to.tabIndex = -1;
    to.style.outline = "none";
    to.focus({ preventScroll: true });
  }, [where, there]);
  return null;
}

function Game() {
  const state = useEmbers();
  const { shown, ready } = state;
  const [leaving, setLeaving] = useState(false);
  const page = useBook();
  // It closes with whatever was on it.
  const last = useRef<Page | null>(null);
  if (page) last.current = page;
  const { Bar, Book } = useParts();
  useKeys();
  useEffect(() => {
    const moment = posed();
    if (moment) void import("./moment.js").then(({ moments }) => pose(...moments[moment]()));
    else wakeUp({ quickly: quickly() });
  }, []);
  /* The rest of it comes while somebody is reading the door. Whoever is already on the way needs it now. */
  const begun = shown !== null;
  useEffect(() => {
    if (!ready) return;
    const soon = setTimeout(askForParts, begun ? 0 : 700);
    return () => clearTimeout(soon);
  }, [ready, begun]);
  return (
    <Room light={shown ? lightOf(shown.coal, shown.most) : ready ? 0.5 : 0.3}>
      <main id="bisel-main" tabIndex={-1} data-at={shown?.place.at ?? (ready ? "door" : undefined)} className="absolute inset-0 outline-none">
        <Where state={state} />
      </main>
      {shown && Bar && <Bar run={shown} back={state.back} busy={state.busy} leave={() => setLeaving(true)} />}
      <p role="status" className="sr-only">{state.said}</p>
      {last.current && Book && <Book page={last.current} open={page !== null} state={state} />}
      <ConfirmDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Give up this winter?"
        description="The coal goes out here, and nobody is remembered for it."
        confirmLabel="Give it up"
        tone="danger"
        onConfirm={goHome}
      />
    </Room>
  );
}
