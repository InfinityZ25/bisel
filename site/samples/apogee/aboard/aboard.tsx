import { Button, Facts, Gauge, IconButton, Island, IslandActivity, Popover, PowerButton, SoundToggle, Surface, cn, type GaugeHandle } from "bisel";
import { ArrowLeft, FastForward, Hand, Navigation, Settings2 } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Lamp, useRoom } from "../parts.js";
import css from "./aboard.css?inline";
import { createAnswers } from "./answers.js";
import { createGame, type Game, type Shown } from "./game.js";
import { useBook } from "./saved.js";
import { Stick } from "./stick.js";
import { chapters, rocks, type Chapter } from "./trip.js";
import { View } from "./window.js";
import { deeds, dials, places } from "./words.js";

const FeelSettings = lazy(() => import("../settings.js"));
const icons = "[&_svg]:size-4.5";

/** Everything after orbit: aboard Wren, outside her, to the Moon and home. */
export default function Aboard({ from, calm, onBack, onAgain }: { /** Where the address says to begin. */ from: string | undefined; calm: () => boolean; onBack: () => void; onAgain: () => void }) {
  const [game] = useState(() => createGame({ chapter: chapters.find((each) => each === from) ?? null, calm }));
  const shown = useSyncExternalStore(game.watch, game.shown, game.shown);
  const [asked, setAsked] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const { chapter, say, why, told, lamps, over, resting } = shown;

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    const answers = createAnswers(stage.current!);
    const forget = game.hear(answers.follow);
    const onHide = () => (document.hidden && answers.hush(), game.hide(document.hidden));
    document.addEventListener("visibilitychange", onHide);
    addEventListener("blur", game.letGo);
    addEventListener("pagehide", game.stop);
    game.hide(document.hidden);
    game.run();
    return () => {
      forget();
      answers.hush();
      document.removeEventListener("visibilitychange", onHide);
      removeEventListener("blur", game.letGo);
      removeEventListener("pagehide", game.stop);
      game.stop();
    };
  }, [game]);
  useEffect(() => {
    if (resting) stage.current?.querySelector<HTMLElement>(".aboard-rests")?.scrollIntoView({ block: "nearest" });
  }, [resting]);

  // The arrows go that way, and the space bar's the button, wherever the focus is that has no use for them itself.
  useEffect(() => {
    const other = (target: HTMLElement) => target.closest?.("[role=dialog], input, a, button:not(.bisel-power)");
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const down = event.type === "keydown";
      if (event.ctrlKey || event.metaKey || event.altKey || (down && target.closest?.("[role=dialog], input"))) return;
      if (game.key(event.key, down)) return void event.preventDefault();
      if ((event.key !== " " && event.key !== "Enter") || (down && other(target))) return;
      event.preventDefault();
      if (!event.repeat) game.press("key", down);
    };
    addEventListener("keydown", onKey);
    addEventListener("keyup", onKey);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("keyup", onKey);
    };
  }, [game]);

  return (
    <div ref={stage} className="aboard">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <View game={game} />
      <header className="apogee-top">
        <div className="flex min-w-0 items-center gap-2">
          <IconButton label="Back to launch control" variant="secondary" onClick={onBack} className={icons}><ArrowLeft aria-hidden /></IconButton>
          <h1 ref={title} tabIndex={-1} className="apogee-name min-w-0 text-small leading-4 text-ink outline-none"><strong className="block text-title leading-5 font-semibold">Wren</strong><span className="font-normal">{places[chapter]}</span></h1>
        </div>
        <div className="flex items-center gap-1.5">
          <SoundToggle className="apogee-sound raised" />
          <Popover label="How it feels" align="end" className="w-72" onOpenChange={() => setAsked(true)} trigger={<IconButton label="Sound, light and shaking" variant="secondary" className={icons}><Settings2 aria-hidden /></IconButton>}>{asked && <Suspense fallback={<div className="h-72" />}><FeelSettings /></Suspense>}</Popover>
        </div>
      </header>
      <div className="apogee-island"><Island label="The trip" contained>
        <IslandActivity
          id="trip"
          label="The trip"
          compact={<span className="flex items-center gap-2.5 px-1"><span className="font-semibold">{places[chapter]}</span><span aria-hidden className="apogee-lamps">{lamps.map(({ name, on, next }) => <Lamp key={name} tone={on ? "good" : undefined} className={next ? "apogee-lamp-on" : undefined} />)}</span></span>}
          expanded={() => <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 p-1">{lamps.map(({ name, on }) => <li key={name} className="flex items-center gap-2 text-caption font-medium"><Lamp tone={on ? "good" : undefined} />{name}</li>)}</ul>}
        />
      </Island></div>
      <section aria-label="Controls" data-over={over || undefined} className="apogee-desk aboard-desk">
        <Surface aria-hidden material="metal" tint="oklch(0.7 0.014 105)" height={0} className="apogee-slab" />
        {told && !over && <p key={told.id} className="apogee-caption">{told.text}</p>}
        <ol aria-hidden className="apogee-board aboard-board">{lamps.map(({ name, on, next }) => <li key={name} data-tone={on ? "good" : undefined} data-on={next || undefined}><span>{name}</span></li>)}</ol>
        {over ? <Home game={game} onAgain={onAgain} /> : (
          <div className="aboard-row">
            <Stick game={game} off={["burn", "up"].includes(chapter)} />
            <div className="aboard-said">
              <p className={cn("apogee-say", "text-ink")}>{resting ? "She’ll wait for you." : say}</p>
              <p className="apogee-why">{resting ? "Go anywhere, or press the button, and it goes on." : why}</p>
              <Helps game={game} shown={shown} />
            </div>
            <Dials game={game} chapter={chapter} />
            <Press game={game} shown={shown} />
          </div>
        )}
      </section>
      <p role="status" className="sr-only">{told ? `${told.text} ` : ""}{say} {why}</p>
    </div>
  );
}

/** Whoever's stuck is taken there. On the long way there's nobody to take anywhere, only time to pass. */
function Helps({ game, shown: { auto, hurry, chapter } }: { game: Game; shown: Shown }) {
  const waits = !auto && (chapter === "across" || chapter === "back");
  return (
    <div className="aboard-helps">
      {waits
        ? <Button size="sm" aria-pressed={hurry} variant={hurry ? "primary" : "secondary"} icon={<FastForward aria-hidden />} onClick={() => game.hurry(!hurry)}>Faster</Button>
        : <Button size="sm" aria-pressed={auto} variant={auto ? "primary" : "secondary"} icon={auto ? <Hand aria-hidden /> : <Navigation aria-hidden />} onClick={() => game.setAuto(!auto)}>{auto ? "My turn" : "Show me"}</Button>}
    </div>
  );
}

/** The one button. It says what it does from where you are, and it's down for as long as it's held. */
function Press({ game, shown: { deed } }: { game: Game; shown: Shown }) {
  const room = useRoom();
  const [down, setDown] = useState(false);
  /** Pressed by something that can't hold: then it stays down until it's pressed again. */
  const stays = useRef(false);
  const press = useCallback((on: boolean) => {
    setDown(on);
    game.press("button", on);
  }, [game]);
  const holds = deed === "engine";
  useEffect(() => {
    if (holds || !stays.current) return;
    stays.current = false;
    press(false);
  }, [holds, press]);
  // What's held with a key is seen to be.
  useEffect(() => game.each(({ trip }) => setDown((now) => (now === trip.held ? now : trip.held))), [game]);
  const said = deed ? deeds[deed] : null;
  return (
    <div className="aboard-press">
      <PowerButton
        label={said?.full ?? "Nothing to do here"}
        size={room === "desk" ? 124 : room === "small" ? 96 : room === "lying" ? 100 : 116}
        tone={deed === "engine" || deed === "chute" ? "warn" : "accent"}
        state={down && said ? "on" : "off"}
        data-empty={!said || undefined}
        onPointerDown={(event) => {
          if (event.button) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          stays.current = false;
          press(true);
        }}
        onPointerUp={() => press(false)}
        onPointerCancel={() => press(false)}
        onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => {
          if (event.detail) return;
          if (holds) (stays.current = !stays.current), press(stays.current);
          else (press(true), setTimeout(() => press(false), 180));
        }}
      >
        {said ? said.word : <span aria-hidden>·</span>}
      </PowerButton>
    </div>
  );
}

/** The two figures that matter now. */
function Dials({ game, chapter }: { game: Game; chapter: Chapter }) {
  const room = useRoom();
  const needles = useRef<(GaugeHandle | null)[]>([]);
  const figures = useRef<(HTMLElement | null)[]>([]);
  const two = dials({ chapter } as Parameters<typeof dials>[0]);
  useEffect(() => {
    let waited = 1;
    return game.each(({ trip, seconds }) => {
      if ((waited += seconds) < 0.1 && seconds) return;
      waited = 0;
      dials(trip).forEach(({ read, format }, index) => {
        const value = read(trip);
        needles.current[index]?.set(value);
        const figure = figures.current[index];
        if (figure && figure.textContent !== format(value)) figure.textContent = format(value);
      });
    });
  }, [game]);
  const now = game.trip();
  return (
    <div className="aboard-dials">
      {two.map(({ name, unit, most, ticks, read, format, scale, zones }, index) => (
        <figure key={name}>
          {room === "desk" && <Gauge ref={(handle) => void (needles.current[index] = handle)} label={name} shape="half" size={112} max={most} ticks={ticks} minor={2} value={read(now)} format={format} scale={scale} zones={zones} mass={0.35} />}
          <figcaption className="apogee-reads"><span>{name}</span><b ref={(element) => void (figures.current[index] = element)}>{format(read(now))}</b><small>{unit}</small></figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Home, and what there is to show for it. */
function Home({ game, onAgain }: { game: Game; onAgain: () => void }) {
  const book = useBook();
  const { rocks: got, best } = game.trip();
  const title = useRef<HTMLParagraphElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <div className="aboard-home">
      <div className="min-w-0">
        <p ref={title} tabIndex={-1} className="apogee-say text-ink outline-none">You’ve been to the Moon.</p>
        <p className="apogee-why">Your footprints are still up there. There’s nothing to blow them away.</p>
      </div>
      <Facts layout="grid" className="aboard-facts" items={[
        { label: "Rocks", value: `${got.length} of ${rocks.length}` },
        { label: "Highest jump", value: best || book.best ? `${(best || book.best).toFixed(1)} m` : "None" },
        { label: "Softest landing", value: book.softest === null ? "The computer’s" : `${book.softest.toFixed(1)} m/s` },
        { label: "Times there", value: String(Math.max(1, book.trips)) },
      ]} />
      <div className="aboard-again">
        <Button onClick={() => game.start()}>Go again</Button>
        <Button variant="primary" onClick={onAgain}>Launch another rocket</Button>
      </div>
    </div>
  );
}
