import { prefersReducedMotion } from "@bisel/react";
import { Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { SampleFrame } from "../../parts/sample.js";
import css from "./apogee.css?inline";
import board from "./board.css?inline";
import { Console } from "./console.js";
import dusk from "./dusk.css?inline";
import instruments from "./instruments.css?inline";
import { getKept, keepFlight } from "./kept.js";
import layout from "./layout.css?inline";
import { getLeft, keepLeft, type Left } from "./left.js";
import lying from "./lying.css?inline";
import { daybreak, nightfall } from "./night.js";
import { startLight } from "./pads.js";
import { recordOf } from "./report.js";
import { rocketOf } from "./rockets.js";
import { createRun, isOver, reopen, told, underWay, type Setup } from "./run.js";

const Hangar = lazy(() => import("./hangar.js"));
const Report = lazy(() => import("./report.view.js"));
const Instead = lazy(() => import("./instead.js"));
const Aboard = lazy(() => import("./aboard/aboard.js"));

const watchHash = (listener: () => void) => {
  addEventListener("hashchange", listener);
  return () => removeEventListener("hashchange", listener);
};
/** Somewhere past the thick of the air the sky goes black, and the room with it. */
const DUSK = 11e3;
/** How often a day is put away, in case nobody says goodbye. */
const SAVES = 2000;

const back = () => {
  location.hash = "";
};

export default function Apogee() {
  const [run] = useState(createRun);
  const hash = useSyncExternalStore(watchHash, () => location.hash, () => "");
  /** Aboard, and on which world and from which part of it on, if the address says so. */
  const aboard = /^#aboard(?:\/([\w-]+(?:\/\w+)?))?$/.exec(hash);
  const place = aboard ? "aboard" : hash === "#hangar" ? "hangar" : /^#flight-\d+$/.test(hash) ? "flight" : "console";
  /** The number this day will have when it's written down, once it has been. */
  const written = useRef(0);
  /** Another that was left half way, while they look at one somebody sent. */
  const waiting = useRef<Left | null>(null);
  /** What they'd rather fly, while there's still one up there. */
  const [instead, setInstead] = useState<Partial<Setup> | null>(null);

  const begin = useCallback(({ at, hurry = false, ...setup }: Setup & { at?: number; hurry?: boolean }) => {
    const { pace, aloft } = getKept();
    written.current = 0;
    daybreak();
    run.setHurry(hurry);
    run.setPaces({ count: pace, aloft });
    run.begin(setup, at);
  }, [run]);
  /** Another day with the rocket they left on the pad. The first ever is a kind one. */
  const roll = useCallback((setup?: Partial<Setup>) => {
    const { rocket, cargo, count } = getKept();
    begin({ rocket: rocketOf(rocket), cargo: cargo[rocket], seed: Math.floor(Math.random() * 1e6), gentle: count === 0, ...setup });
  }, [begin]);
  /** It isn't left hanging: whatever's under way is stopped, and goes in the book as that. */
  const finish = useCallback(() => {
    if (!underWay(run.shown().day)) return;
    if (run.shown().day.phase === "final") run.order({ do: "hold" });
    run.order({ do: run.shown().day.phase === "count" ? "scrub" : "end" });
  }, [run]);

  useEffect(() => {
    let [saved, orders] = [0, -1];
    const save = () => {
      const { day, still } = run.shown();
      const left = run.left();
      saved = performance.now();
      if (left) {
        // They've started another. The one that was waiting won't be flown any more.
        const other = waiting.current;
        waiting.current = null;
        if (other) end(other);
        keepLeft(left);
      } else if (isOver(day) && !still) keepLeft(null);
    };
    const look = () => {
      const { day, mission, still } = run.shown();
      // Only for whoever's there to see it.
      if (day.body.height > DUSK && day.phase !== "lost" && !/^#(hangar|flight|aboard)/.test(location.hash)) nightfall();
      if (!written.current && isOver(day)) {
        written.current = getKept().count + 1;
        keepFlight(recordOf(mission.day, { id: written.current, seed: mission.seed, gentle: mission.gentle }));
        if (!still && !waiting.current) keepLeft(null);
      } else if (mission.given.length !== orders || performance.now() - saved > SAVES) {
        orders = mission.given.length;
        save();
      }
    };
    const forget = run.watch(look);

    // What the address says when it's opened, or else the day they left, or else a new one. And each time it's changed to another day.
    const sent = told(location.hash);
    const left = getLeft();
    const same = left && sent && sent.at === undefined && left.seed === sent.seed && left.rocket === sent.rocket.id;
    if (sent && !same) {
      waiting.current = left;
      begin(sent);
    } else {
      const { pace, aloft } = getKept();
      run.setPaces({ count: pace, aloft });
      run.setHurry(sent?.hurry ?? false);
      if (!left || !run.resume(left)) roll(sent ?? undefined);
    }
    const onHash = () => {
      const other = told(location.hash);
      if (!other) return;
      finish();
      begin(other);
    };
    const onHide = () => void (document.hidden && save());
    addEventListener("hashchange", onHash);
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      removeEventListener("hashchange", onHash);
      removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onHide);
      save();
      forget();
      run.stop();
      daybreak();
    };
  }, [run, begin, roll, finish]);

  /** Where they are now, and the console again after it. */
  const was = useRef(place);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    // What had the focus has gone. It goes on from the console, and not from the top of the page.
    if (place === "console" && was.current !== place) main.current?.focus({ preventScroll: true });
    was.current = place;
    run.setAway(place !== "console");
    // It's only dark up there. The hangar has a door.
    if (place === "aboard") nightfall(true);
    else if (place === "console" && run.shown().day.body.height > DUSK) nightfall();
    else daybreak();
  }, [run, place]);

  // A pad's for all of it, whichever room they're in.
  useEffect(() => startLight(main.current!, {
    back: () => /^#(hangar|flight)/.test(location.hash) && back(),
    view: () => (/^#(hangar|flight|aboard)/.test(location.hash) ? back() : (location.hash = "hangar")),
  }), []);

  const report = () => {
    if (written.current) location.hash = `flight-${written.current}`;
  };
  const onRoll = (setup?: Partial<Setup>) => {
    if (underWay(run.shown().day)) return setInstead(setup ?? {});
    roll(setup);
    back();
  };
  const calm = useCallback(() => prefersReducedMotion(), []);

  return (
    <SampleFrame slug="apogee" app>
      <style dangerouslySetInnerHTML={{ __html: css + board + instruments + layout + lying + dusk }} />
      <main ref={main} id="bisel-main" tabIndex={-1} className="relative h-full overflow-clip outline-none">
        <div inert={place !== "console"} className="h-full"><Console run={run} calm={calm} onReport={report} onHangar={() => (location.hash = "hangar")} onAboard={() => (location.hash = "aboard")} /></div>
        {place === "aboard" && <Suspense fallback={<div className="apogee-wait" />}><Aboard key={aboard![1] ?? ""} from={aboard![1]} calm={calm} onBack={back} onAgain={() => (location.hash = "hangar")} /></Suspense>}
        {(place === "hangar" || place === "flight") && (
          <div data-scrolls="" className="apogee-page">
            <Suspense>
              {place === "hangar" ? <Hangar run={run} onBack={back} onRoll={onRoll} /> : <Report id={Number(hash.slice(8))} onBack={back} onRoll={onRoll} />}
              {instead && <Instead day={run.shown().day} rocket={instead.rocket ?? rocketOf(getKept().rocket)} onClose={() => setInstead(null)} onGo={() => { setInstead(null); finish(); roll(instead); back(); }} />}
            </Suspense>
          </div>
        )}
      </main>
    </SampleFrame>
  );
}

/** Writes down one that was left and won't be gone back to. */
function end(left: Left) {
  const mission = reopen(left);
  if (!mission) return;
  if (mission.day.phase === "final") mission.order({ do: "hold" });
  mission.order({ do: mission.day.phase === "count" ? "scrub" : "end" });
  if (isOver(mission.day)) keepFlight(recordOf(mission.day, { id: getKept().count + 1, seed: mission.seed, gentle: mission.gentle }));
}
