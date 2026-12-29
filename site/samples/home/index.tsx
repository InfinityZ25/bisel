import { AvatarGroup, BarChart, Button, ChartHeader, cn, IconButton, Panel, still, Swap, Ticker, toast, useAppearance } from "@bisel/react";
import { ArrowLeft, DoorClosed, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { GoingOn, type Shape } from "./bar.js";
import { ALWAYS_ON, HEATING, VISITOR, energy, evening, morning, sameHome, scenes as given, type Home, type Opening, type Scene } from "./data.js";
import { Day } from "./day.js";
import { HEIGHT, lamps, lampsIn, rooms, roomOf, WIDTH, type Lamp, type RoomId } from "./flat.js";
import css from "./home.css?inline";
import { createLight, type Aim } from "./light.js";
import { Plan, SHEET, useBeforePaint, type By } from "./plan.js";
import { RoomControls } from "./room.js";
import { Scenes } from "./scenes.js";
import { clock } from "./sky.js";

const useMedia = (query: string) =>
  useSyncExternalStore((changed) => { const media = matchMedia(query); media.addEventListener("change", changed); return () => media.removeEventListener("change", changed); }, () => matchMedia(query).matches, () => false);
const useRoom = (): RoomId | null => {
  const hash = useSyncExternalStore((changed) => (addEventListener("hashchange", changed), () => removeEventListener("hashchange", changed)), () => location.hash.slice(1), () => "");
  return rooms.find((room) => room.id === hash)?.id ?? null;
};
const goTo = (room: RoomId | null) => {
  location.hash = room ?? "flat";
};
const aimOf = (home: Home, minute: number): Aim => ({ lamps: home.lamps, blinds: home.blinds, minute });

export default function Nido() {
  const [appearance] = useAppearance();
  const prefersDark = useMedia("(prefers-color-scheme: dark)");
  const phone = useMedia("(width < 40rem)");
  const selected = useRoom();
  // Until something is touched, the flat is as it would be at this hour: a morning in the light, an evening in the dark.
  const opening = appearance === "dark" || (appearance === "system" && prefersDark) ? evening : morning;
  const [touched, setTouched] = useState<Opening | null>(null);
  const at = touched ?? opening;
  const { home } = at;
  // The rooms warm up by themselves, which nobody touched.
  const [crept, setCrept] = useState<{ since: number; temperatures: Opening["temperatures"] } | null>(null);
  const temperatures = crept?.since === at.now ? crept.temperatures : at.temperatures;
  const [away, setAway] = useState<number | null>(null);
  const minute = away ?? at.now;

  const [light] = useState(() => createLight(aimOf(home, minute)));
  /** How long the light takes to get there, by what asked for it. */
  const pace = useRef<number | null>(null);
  useBeforePaint(() => {
    light.aim(aimOf(home, minute), pace.current === null || still() ? null : pace.current);
  }, [light, home, minute]);
  // The page wakes up not knowing whether it's dark, and finds out before it's seen: that isn't the sun going down.
  useEffect(() => {
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (pace.current = 0.9))));
    return () => cancelAnimationFrame(frame);
  }, []);

  const latest = useRef({ at, temperatures });
  useBeforePaint(() => {
    latest.current = { at, temperatures };
  });
  const change = (to: (home: Home) => Partial<Home>, seconds: number) => {
    pace.current = seconds;
    setTouched((now) => {
      const from = now ?? latest.current.at;
      return { ...from, home: { ...from.home, ...to(from.home) } };
    });
  };
  const setLamps = (change: (id: Lamp["id"], now: Home["lamps"][Lamp["id"]]) => Home["lamps"][Lamp["id"]]) => (from: Home) => ({ lamps: Object.fromEntries(lamps.map(({ id }) => [id, change(id, from.lamps[id])])) as Home["lamps"] });
  const onLamp = (lamp: Lamp, level: number, by: By) =>
    change(setLamps((id, now) => (id !== lamp.id ? now : level < 0 ? { ...now, level: now.last } : { ...now, level, last: level || now.last })), by === "press" ? 0.34 : 0.1);

  // Every room creeps towards what's wanted, as long as someone is looking.
  const creeping = rooms.some((room) => room.id !== "balcony" && Math.abs(temperatures[room.id] - home.wanted[room.id]) > 0.05);
  useEffect(() => {
    if (!creeping) return;
    const tick = setInterval(() => {
      if (document.hidden) return;
      const { at: { now, home: { wanted } }, temperatures: from } = latest.current;
      const closer = (id: RoomId) => (id === "balcony" ? from[id] : Math.round((from[id] + Math.max(-0.1, Math.min(0.1, wanted[id] - from[id]))) * 10) / 10);
      setCrept({ since: now, temperatures: Object.fromEntries(rooms.map(({ id }) => [id, closer(id)])) as Opening["temperatures"] });
    }, 2400);
    return () => clearInterval(tick);
  }, [creeping]);

  /* ---- Scenes ---- */
  const [scenes, setScenes] = useState(given);
  const active = scenes.find((scene) => sameHome(scene.home, home))?.id ?? null;
  const said = useRef<number | null>(null);
  const before = useRef<Home | null>(null);
  const choose = (scene: Scene) => {
    if (active === scene.id) return;
    // Going through several, one undo takes back all of them.
    if (!before.current || !given.concat(scenes).some((each) => sameHome(each.home, home))) before.current = home;
    const back = before.current;
    change((from) => ({ ...scene.home, lamps: Object.fromEntries(lamps.map(({ id }) => [id, { ...scene.home.lamps[id], last: scene.home.lamps[id].level || from.lamps[id].last }])) as Home["lamps"] }), 0.9);
    if (said.current) toast.dismiss(said.current);
    said.current = toast(scene.name, { description: describe[scene.id], action: { label: "Undo", onSelect: () => { before.current = null; change(() => back, 0.9); } } });
  };
  const keep = (name: string) => setScenes((now) => [...now, { id: `own-${name.toLowerCase()}`, name, home, minute, own: true }]);
  const remove = (scene: Scene) => {
    const place = scenes.indexOf(scene);
    setScenes((now) => now.filter((each) => each !== scene));
    toast(`${scene.name} removed`, { action: { label: "Undo", onSelect: () => setScenes((now) => now.toSpliced(place, 0, scene)) } });
  };

  /* ---- The door ---- */
  const [shape, setShape] = useState<Shape>("music");
  const [someone, setSomeone] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const rung = useRef(false);
  const now = useRef(shape);
  useEffect(() => {
    now.current = shape;
  });
  useEffect(() => {
    // Once someone is at home on the page, the bell goes. Not in the middle of setting a timer.
    let timer: ReturnType<typeof setTimeout>;
    const ring = () => {
      if (rung.current) return;
      if (now.current !== "music") return void (timer = setTimeout(ring, 4000));
      rung.current = true;
      setSomeone(true);
      setShape("ringing");
    };
    const start = () => void (timer = setTimeout(ring, 14000));
    addEventListener("pointerdown", start, { once: true });
    return () => {
      removeEventListener("pointerdown", start);
      clearTimeout(timer);
    };
  }, []);
  const letIn = () => {
    setDoorOpen(true);
    const welcome = someone;
    setTimeout(() => {
      setShape("open");
      if (!welcome) return;
      setSomeone(false);
      setTouched((now) => { const from = now ?? latest.current.at; return { ...from, people: [...from.people, VISITOR] }; });
      // The hall lights up for whoever comes in.
      change(setLamps((id, lamp) => (id === "hall" && lamp.level < 60 ? { ...lamp, level: 60, last: 60 } : lamp)), 0.6);
    }, 700);
    setTimeout(() => {
      setDoorOpen(false);
      setShape((at) => (at === "open" ? "music" : at));
    }, 3600);
  };

  const room = selected ? roomOf(selected) : null;
  const [last, setLast] = useState(room);
  if (room && room !== last) setLast(room);
  const shown = room ?? last;
  useEffect(() => {
    if (!selected || phone) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && !event.defaultPrevented && goTo(null);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [selected, phone]);
  const scroller = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selected) scroller.current?.scrollTo({ top: 0, behavior: still() ? "instant" : "smooth" });
  }, [selected]);

  const controls = shown && (
    <RoomControls
      room={shown}
      home={home}
      temperature={temperatures[shown.id]}
      light={light}
      onLamp={onLamp}
      onWarmth={(lamp, warmth) => change(setLamps((id, from) => (id === lamp.id ? { ...from, warmth } : from)), 0.1)}
      onAll={(id, on) => { const own = lampsIn(id).map((lamp) => lamp.id); change(setLamps((each, from) => (own.includes(each) ? { ...from, level: on ? from.last : 0 } : from)), 0.4); }}
      onBlind={(id, down) => change((from) => ({ blinds: { ...from.blinds, [id]: down } }), 0.4)}
      onWanted={(id, degrees) => change((from) => ({ wanted: { ...from.wanted, [id]: degrees } }), 0.4)}
    />
  );
  const watts = Math.round(ALWAYS_ON + lamps.reduce((sum, lamp) => sum + (lamp.watts * home.lamps[lamp.id].level) / 100, 0) + rooms.reduce((sum, { id }) => sum + (id !== "balcony" && home.wanted[id] - temperatures[id] > 0.05 ? HEATING : 0), 0) + (home.playing ? 14 : 0));
  const today = useMemo(() => energy(at.now), [at.now]);
  const total = today.reduce((sum, { values }) => sum + (values[0] ?? 0), 0);

  return (
    <SampleFrame slug="home" app>
      <style>{css}</style>
      <main ref={scroller} id="bisel-main" tabIndex={-1} className="nido-house flex h-full flex-col outline-none max-sm:overflow-y-auto max-sm:overscroll-contain lg:flex-row">
        <section aria-label="The flat" className="nido-stage relative min-w-0 shrink-0 sm:min-h-0 sm:flex-[1.5] lg:flex-1">
          <Plan
            light={light}
            home={home}
            temperatures={temperatures}
            selected={selected}
            phone={phone}
            doorOpen={doorOpen}
            onRoom={goTo}
            onLamp={onLamp}
            door={
              <Button size="sm" data-over-plan icon={<DoorClosed aria-hidden />} onClick={() => setShape(someone ? "door" : shape === "door" ? "music" : "door")} className="nido-door absolute text-caption" style={{ left: `${(502 / WIDTH) * 100}%`, top: `${((HEIGHT + 6) / HEIGHT) * 100}%` }}>Front door</Button>
            }
          >
            <div data-over-plan className={cn("nido-top isolate absolute inset-x-0 top-0 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 px-6 pt-4 transition-opacity duration-200 max-sm:px-4 max-sm:pt-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)_minmax(0,1fr)]", phone && selected && "invisible opacity-0")}>
              <div className="min-w-0">
                <h1 className="text-title font-semibold text-ink">Nido</h1>
                <p className="truncate text-small text-ink-3">Thursday, {at.outside}° outside</p>
              </div>
              <Day light={light} minute={minute} now={at.now} onChange={(to) => { pace.current = 0.4; setAway(to === at.now ? null : to); }} className="max-sm:order-last max-sm:col-span-2 max-sm:mt-1" />
              <div className="flex h-9 justify-end max-sm:h-10 max-sm:items-center">
                <Button size="sm" icon={<Undo2 aria-hidden />} onClick={() => { pace.current = 0.9; setAway(null); }} inert={away === null} className={cn("transition-[opacity,scale,background-color] duration-200", away === null && "scale-95 opacity-0")}>Back to {clock(at.now)}</Button>
              </div>
            </div>
          </Plan>
        </section>
        <aside aria-label={room && !phone ? room.name : "The house"} className="nido-side relative border-line bg-surface sm:min-h-0 sm:flex-1 sm:overflow-y-auto sm:overscroll-contain sm:border-t lg:w-100 lg:flex-none lg:border-s lg:border-t-0">
          <Swap id={!phone && room ? room.id : "house"} direction={!phone && room ? 1 : -1}>
            {!phone && room ? (
              <div className="mx-auto max-w-2xl px-6 pt-4 pb-8 max-lg:pb-[calc(var(--bisel-bar-space,0px)+2rem)]">
                <div className="mb-4 flex items-center gap-2">
                  <IconButton label="The whole flat" onClick={() => goTo(null)} className="-ms-2.5"><ArrowLeft aria-hidden /></IconButton>
                  <h2 className="min-w-0 flex-1 truncate text-heading font-semibold text-ink">{room.name}</h2>
                </div>
                {controls}
              </div>
            ) : (
              <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-7 px-6 pt-4 pb-8 max-lg:pb-[calc(var(--bisel-bar-space,0px)+2rem)] max-sm:px-4">
                <Scenes scenes={scenes} active={active} onChoose={choose} onKeep={keep} onRemove={remove} />
                <section aria-labelledby="nido-in" className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 id="nido-in" className="text-body font-semibold text-ink">At home</h2>
                    <p className="text-small text-ink-3">{at.people.length > 1 ? `${at.people.slice(0, -1).join(", ")} and ${at.people.at(-1)}` : at.people[0]}</p>
                  </div>
                  <AvatarGroup people={at.people.map((name) => ({ name }))} max={5} />
                </section>
                <section>
                  <ChartHeader title="Electricity today" value={<><Ticker>{total.toFixed(1)}</Ticker> kWh</>} note={<>Using <Ticker className="font-medium text-ink-2">{`${watts} W`}</Ticker> now</>} />
                  <BarChart label="Kilowatt hours, every two hours. Most of it goes at breakfast and at supper." height={104} series={[{ name: "Used" }]} data={today} format={(value) => `${value.toFixed(1)}`} />
                </section>
              </div>
            )}
          </Swap>
        </aside>
        <GoingOn shape={shape} onShape={setShape} playing={home.playing} onPlaying={(playing) => change(() => ({ playing }), 0.4)} someone={someone} onLetIn={letIn} onSendAway={() => { setSomeone(false); setShape("music"); }} className="nido-bar lg:end-103" />
      </main>
      <Panel open={phone && room !== null} onClose={() => goTo(null)} dismissible detents={[SHEET, 1]} title={shown?.name} className="backdrop:bg-transparent!">
        {controls}
      </Panel>
    </SampleFrame>
  );
}

const describe: Record<string, string> = {
  morning: "Blinds up, music on, bathroom to 22.5°",
  out: "Everything off, heating down to 17°",
  film: "Blinds down, bookshelf low, music off",
  night: "Bedside lamps and Lia’s moon, 18°",
};
