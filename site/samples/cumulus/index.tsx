import { Button, cn, TabBar } from "@bisel/react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { SampleFrame } from "../../parts/sample.js";
import css from "./cumulus.css?inline";
import { Barometer } from "./desk/barometer.js";
import { Both } from "./desk/both.js";
import { Days } from "./desk/days.js";
import { GoodFor, useGoodHours } from "./desk/good.js";
import { Moon, SunPath } from "./desk/heavens.js";
import { Lamp } from "./desk/lamp.js";
import { RainGauge } from "./desk/rain.js";
import { BarLight, RoomLight, Shaded } from "./desk/room.js";
import { scrollsIn } from "./desk/scroll.js";
import { Far, Tide } from "./desk/tide.js";
import { Wind } from "./desk/wind.js";
import { Header, rooms } from "./header.js";
import { liveliest } from "./model/ahead.js";
import { townOf, type Town } from "./model/island.js";
import type { Units } from "./model/say.js";
import { Rail } from "./rail/rail.js";
import { isAddress, readAddress, writeAddress, type Room } from "./show/address.js";
import { lookFrom, show, startClock, timeNow, useShown } from "./show/clock.js";
import { mindLamp, startLamp } from "./show/lamp.js";
import { readMemory, remember, useMemory } from "./show/memory.js";
import { Sighted } from "./show/sight.js";
import sizes from "./sizes.css?inline";
import { Towns } from "./towns.js";
import { Beside } from "./window/beside.js";
import type { Pane } from "./window/pane.js";
import { Shutters } from "./window/shutters.js";
import { useWarnings, Warnings } from "./window/warnings.js";
import { Clothes, WindowPane } from "./window/window.js";

const Island = lazy(() => import("./map/map.js"));

/** The next two days, with whatever's marked on them. */
function Time({ units, className }: { units: Units; className?: string }) {
  const { best } = useGoodHours();
  const { all } = useWarnings(units);
  return <div className={cn("relative", className)}><Rail units={units} good={best} warnings={all} /></div>;
}
/** On a desk they're a ruler that lies under the window, and stays within reach while the rest goes by. */
function Ruler({ units }: { units: Units }) {
  return (
    <Shaded high={1.4} className="cumulus-ruler">
      <div className="cumulus-ruled edge bg-surface"><Time units={units} /></div>
      <BarLight />
    </Shaded>
  );
}
/** What holds the glass, whatever's behind it. */
function Frame({ frame, children }: { frame: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return (
    <div ref={frame} className="cumulus-place">
      <Shaded high={1.6} className="cumulus-frame"><div className="cumulus-sash edge bg-surface">{children}</div></Shaded>
    </div>
  );
}

function Greeting({ onRoom }: { onRoom: (room: Room) => void }) {
  const name = useShown(({ here }) => here.town.name);
  return (
    <section data-glass aria-label="Welcome" className="cumulus-warning">
      <p className="text-title font-semibold text-ink">Is this your window?</p>
      <p className="mt-0.5 text-small text-pretty text-ink-2">It looks out over {name}. Pull the strip under it and the next two days go by.</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <Button size="sm" variant="primary" onClick={() => remember({ met: true })}>It is now</Button>
        <Button size="sm" onClick={() => { remember({ met: true }); onRoom("towns"); }}>Show me the others</Button>
      </div>
    </section>
  );
}

export default function Cumulus() {
  const memory = useMemory();
  const [room, setRoom] = useState<Room>("window");
  const [ready, setReady] = useState(false);
  const [below, setBelow] = useState(500);
  const [frame, pane, scroller] = [useRef<HTMLDivElement>(null), useRef<Pane | null>(null), useRef<HTMLElement>(null)];
  /** An hour from the address stands still, and so does what greets people. */
  const fixed = useRef<number | null>(null);
  /** The address as it last stood, or null before there was any. */
  const stood = useRef<string | null>(null);

  const write = useCallback((to: Room, push = false) => {
    const { here, there } = show;
    const hash = writeAddress({ room: to, town: here.town, other: there?.town ?? null, at: fixed.current });
    if (hash !== location.hash) history[push ? "pushState" : "replaceState"](history.state, "", hash);
    stood.current = hash;
  }, []);
  useEffect(() => {
    let stop = () => {};
    const open = () => {
      // The skip link has an address too, and it isn't one of these: it moves the focus, and leaves them where they are.
      if (!isAddress(location.hash)) {
        history.replaceState(history.state, "", stood.current || location.pathname);
        if (stood.current !== null) return;
      }
      stood.current = location.hash;
      const kept = readMemory();
      const address = readAddress(location.hash);
      fixed.current = address.at;
      const town = address.town ?? (kept.met ? townOf(kept.town)! : liveliest(address.at ?? timeNow()));
      const other = address.town ? address.other : (townOf(kept.other) ?? null);
      stop();
      const stops = [startClock(town, other === town ? null : other, address.at), startLamp()];
      stop = () => stops.forEach((each) => each());
      setRoom(address.room);
      setReady(true);
    };
    open();
    addEventListener("popstate", open);
    addEventListener("hashchange", open);
    return () => {
      stop();
      removeEventListener("popstate", open);
      removeEventListener("hashchange", open);
    };
  }, []);
  // Pulled, forgotten or put back: whoever did it, it's the lamp's to follow.
  useEffect(mindLamp, [memory.lamp]);
  useEffect(() => scrollsIn(scroller.current), []);
  useEffect(() => {
    const element = frame.current;
    if (!element) return setBelow(56);
    const sized = new ResizeObserver(() => setBelow(element.offsetTop + element.offsetHeight));
    sized.observe(element);
    return () => sized.disconnect();
  }, [room]);

  const go = (to: Room) => {
    if (to === room) return;
    setRoom(to);
    write(to, true);
    scroller.current?.scrollTo({ top: 0 });
  };
  const choose = (town: Town) => {
    const other = show.there?.town === town ? show.here.town : (show.there?.town ?? null);
    lookFrom(town, other);
    remember({ town: town.id, other: other?.id ?? null, met: true });
    if (room === "towns") go("window");
    else write(room);
  };
  const beside = (town: Town | null) => {
    lookFrom(show.here.town, town);
    remember({ town: show.here.town.id, other: town?.id ?? null, met: true });
    if (town && room !== "window") go("window");
    else write(room);
  };
  const putAway = () => {
    beside(null);
    // What they pressed has gone along with the town.
    scroller.current?.querySelector<HTMLElement>("[data-compare]")?.focus({ preventScroll: true });
  };
  const both = useShown(({ there }) => there !== null);
  const sea = useShown(({ here }) => here.town.tides !== undefined);
  const greets = ready && !memory.met && fixed.current === null;

  return (
    <SampleFrame slug="cumulus" app>
      <style>{css + sizes}</style>
      <div className="cumulus" data-ready={ready || undefined} data-room={room} data-shutters={(memory.shutters && room === "window") || undefined}>
        <main ref={scroller} id="bisel-main" tabIndex={-1} className="cumulus-scroll">
          <div className="cumulus-desk">
            <Header room={room} units={memory} onRoom={go} onTown={choose} onBeside={beside} />
            {room === "window" && (
              <Frame frame={frame}>
                <WindowPane units={memory} pane={pane}>
                  <Shutters />
                  {both ? <Beside pane={pane} units={memory} onLeave={putAway} /> : greets ? <Greeting onRoom={go} /> : ready && <Warnings units={memory} />}
                </WindowPane>
              </Frame>
            )}
            {room === "map" && <Frame frame={frame}><Suspense fallback={<div className="cumulus-window cumulus-map" />}><Island units={memory} onChoose={choose} onLook={() => go("window")} /></Suspense></Frame>}
            <Ruler units={memory} />
            {room === "window" && (
              <>
                <Lamp />
                <div className="cumulus-pieces">
                  <Sighted><Clothes className="whole" /></Sighted>
                  {both && <Sighted><Both units={memory} className="whole" /></Sighted>}
                  <Sighted><Barometer /></Sighted>
                  <Sighted><Wind units={memory} /></Sighted>
                  <Sighted><RainGauge className="roomy" /></Sighted>
                  <Sighted><SunPath className="roomy" /></Sighted>
                  <Sighted><Days units={memory} className="whole" /></Sighted>
                  <Sighted>{sea ? <Tide className="wide" /> : <Far className="wide" />}</Sighted>
                  <Sighted><Moon /></Sighted>
                  <Sighted><GoodFor /></Sighted>
                </div>
              </>
            )}
            {room === "towns" && <Towns units={memory} onChoose={choose} />}
            <RoomLight below={below} />
          </div>
        </main>
        <div className="cumulus-dock">
          <Time units={memory} className="cumulus-docktime" />
          <TabBar label="Where to look" places={rooms.map((each) => ({ ...each }))} value={room} onValueChange={(to) => go(to as Room)} contained className="cumulus-tabs" />
          <BarLight />
        </div>
      </div>
    </SampleFrame>
  );
}

