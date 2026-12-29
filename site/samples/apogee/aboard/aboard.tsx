import { Button, Facts, Gauge, IconButton, Island, IslandActivity, PowerButton, SoundToggle, Surface, cn, type GaugeHandle } from "@bisel/react";
import { ArrowLeft, FastForward, Hand, Navigation, Pause, X } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { relight, takePad, useByPad } from "../pads.js";
import { Key, Lamp, useRoom } from "../parts.js";
import css from "./aboard.css?inline";
import { createAnswers } from "./answers.js";
import { Chooser } from "./chooser.js";
import { createGame, type Game, type Shown } from "./game.js";
import { Overlay, Saved } from "./overlay.js";
import { useBook } from "./saved.js";
import type { By } from "./state.js";
import { Stick } from "./stick.js";
import { View } from "./window.js";
import { called, deeds, dials } from "./words.js";
import { worldOf } from "./worlds.js";

const Menu = lazy(() => import("./menu.js"));
const icons = "[&_svg]:size-4.5";

/** Everything after orbit: aboard Wren, outside her, to the Moon, to wherever's next, and home. */
export default function Aboard({ from, calm, onBack, onAgain }: { /** Where the address says to begin. */ from: string | undefined; calm: () => boolean; onBack: () => void; onAgain: () => void }) {
  const [game] = useState(() => createGame({ from, calm }));
  const shown = useSyncExternalStore(game.watch, game.shown, game.shown);
  /** She waits, for as long as the menu's open. It isn't fetched before. */
  const [paused, setPaused] = useState(false);
  const [asked, setAsked] = useState(false);
  const [by, setBy] = useState<By>(() => (matchMedia("(pointer: coarse)").matches ? "touch" : "keys"));
  const stage = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const { chapter, place, choice, say, why, told, lamps, over, resting, hud, saved } = shown;
  const pause = useCallback((on: boolean) => {
    if (on) setAsked(true);
    setPaused(on);
    game.pause(on);
  }, [game]);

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
  // Whatever was touched last is what it's done with, and what's said is about that.
  const pad = useByPad() !== null;
  const now = pad ? "pad" : by;
  useEffect(() => game.by(now), [game, now]);
  useEffect(() => {
    const onHand = (event: Event) => {
      const { pointerType } = event as PointerEvent;
      setBy(event.type === "keydown" || pointerType === "mouse" ? "keys" : "touch");
    };
    addEventListener("pointerdown", onHand, true);
    addEventListener("keydown", onHand, true);
    return () => {
      removeEventListener("pointerdown", onHand, true);
      removeEventListener("keydown", onHand, true);
    };
  }, []);
  useEffect(() => {
    if (resting) stage.current?.querySelector<HTMLElement>(".aboard-rests")?.scrollIntoView({ block: "nearest" });
  }, [resting]);

  // A pad's stick is the stick, and its lowest button is the button. Once it's over there's nothing left to fly, and it only chooses.
  const done = useRef(over);
  useEffect(() => {
    done.current = over;
  }, [over]);
  useEffect(() => takePad({
    way: () => !done.current,
    steer(x, y) {
      if (done.current && (x || y)) return false;
      game.steer([x, -y]);
      return true;
    },
    lean(x, y) {
      if (done.current) return false;
      game.lean(x || y ? [x, -y] : null);
      return true;
    },
    button(name, down) {
      if (done.current && down) return false;
      if (name === "a") return game.press("pad", down), true;
      // Out there it's what shoots. Everywhere else it's the button, for whoever's used to that.
      if (name === "rt") return down && game.shoots(false) ? game.shoot("pad", true) : (game.press("trigger", down), down || game.shoot("pad", false)), true;
      if (!down) return true;
      const { auto, hurry, choice } = game.shown();
      const on = name === "r" ? 1 : -1;
      if (name === "b" && game.shut()) return true;
      if (name === "b" || name === "lt") return game.dashes() && (game.dash(true), game.dash(false)), true;
      if (name === "x") return choice || game.setAuto(!auto), true;
      if (name === "y") return game.hurry(!hurry), true;
      if (name === "l" || name === "r") return choice ? game.choose(on, true) : game.swap(on), true;
      return false;
    },
  }), [game]);
  useEffect(() => relight());

  // The arrows go that way, and the space bar's the button, wherever the focus is that has no use for them itself.
  useEffect(() => {
    const other = (target: HTMLElement) => target.closest?.("[role=dialog], input, a, button:not(.bisel-power)");
    /** Those of the two that went down for the button. */
    const ours = new Set<string>();
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const down = event.type === "keydown";
      if (event.ctrlKey || event.metaKey || event.altKey || (down && target.closest?.("[role=dialog], input"))) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if ((key === "Escape" || key === "p") && down && !event.repeat) {
        if (key === "p" || !game.shut()) pause(true);
        return void event.preventDefault();
      }
      if (game.key(key, down)) return void event.preventDefault();
      if (key === "f") return event.repeat || game.shoot("f", down);
      if (key === "Shift") return void (event.repeat || !down || !game.dashes() || (game.dash(true), game.dash(false)));
      if (down && !event.repeat && (key === "q" || key === "e")) return game.swap(key === "e" ? 1 : -1);
      if (down && /^[1-5]$/.test(key)) return game.swap(0, Number(key) - 1);
      if (key !== " " && key !== "Enter") return;
      if (down && other(target)) return void (event.repeat || ours.delete(event.key));
      // What went down on another button has to come up on it too, or that's never pressed.
      if (down) ours.add(event.key);
      else if (!ours.delete(event.key)) return;
      event.preventDefault();
      if (!event.repeat) game.press("key", down);
    };
    addEventListener("keydown", onKey);
    addEventListener("keyup", onKey);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("keyup", onKey);
    };
  }, [game, pause]);

  return (
    <div ref={stage} className="aboard">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <View game={game} />
      <header className="apogee-top">
        <div className="flex min-w-0 items-center gap-2">
          <IconButton label="Back to launch control" variant="secondary" onClick={onBack} className={icons}><ArrowLeft aria-hidden /></IconButton>
          <h1 ref={title} tabIndex={-1} className="apogee-name min-w-0 text-small leading-4 text-ink outline-none"><strong className="block text-title leading-5 font-semibold">Wren</strong><span className="font-normal">{place}</span></h1>
        </div>
        <div className="flex items-center gap-1.5">
          <SoundToggle className="apogee-sound raised" />
          <IconButton data-settings="" label="Stop for a while" variant="secondary" onClick={() => pause(true)} className={icons}><Pause aria-hidden /></IconButton>
        </div>
      </header>
      {!over && <Overlay game={game} hud={hud} />}
      <Saved times={saved} />
      <div className="apogee-island"><Island label="The trip" contained>
        <IslandActivity
          id="trip"
          label="The trip"
          compact={<span className="flex items-center gap-2.5 px-1"><span className="font-semibold">{place}</span><span aria-hidden className="apogee-lamps">{lamps.map(({ name, on, next }) => <Lamp key={name} tone={on ? "good" : undefined} className={next ? "apogee-lamp-on" : undefined} />)}</span></span>}
          expanded={() => <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 p-1">{lamps.map(({ name, on }) => <li key={name} className="flex items-center gap-2 text-caption font-medium"><Lamp tone={on ? "good" : undefined} />{name}</li>)}</ul>}
        />
      </Island></div>
      <section aria-label="Controls" data-over={over || undefined} className="apogee-desk aboard-desk">
        <Surface aria-hidden material="metal" tint="oklch(0.7 0.014 105)" height={0} className="apogee-slab" />
        {told && !over && <p key={told.id} className="apogee-caption">{told.text}</p>}
        {choice && <Chooser game={game} choice={choice} />}
        <ol aria-hidden className="apogee-board aboard-board">{lamps.map(({ name, on, next }) => <li key={name} data-tone={on ? "good" : undefined} data-on={next || undefined}><span>{name}</span></li>)}</ol>
        {over ? <Home game={game} onAgain={onAgain} /> : (
          <div className="aboard-row">
            <Stick game={game} off={!choice && ["burn", "up"].includes(chapter)} />
            <div className="aboard-said">
              <p className={cn("apogee-say", "text-ink")}>{resting ? "She’ll wait for you." : say}</p>
              <p className="apogee-why">{resting ? "Go anywhere, or press the button, and it goes on." : why}</p>
              <Helps game={game} shown={shown} />
            </div>
            <Dials game={game} shown={shown} />
            <Press game={game} shown={shown} />
          </div>
        )}
      </section>
      {asked && <Suspense fallback={null}><Menu game={game} by={now} open={paused} onClose={() => pause(false)} /></Suspense>}
      <p role="status" className="sr-only">{told ? `${told.text} ` : ""}{say} {why}</p>
    </div>
  );
}

/** Whoever's stuck is taken there. On the long way there's nobody to take anywhere, only time to pass. */
function Helps({ game, shown: { auto, hurry, chapter, choice } }: { game: Game; shown: Shown }) {
  const waits = !auto && (chapter === "across" || chapter === "back");
  return (
    // Pressed by hand it doesn't keep the keyboard: the space bar's still the button.
    <div className="aboard-helps" onClick={(event) => void (event.detail && (document.activeElement as HTMLElement | null)?.blur())}>
      {choice
        ? <Button size="sm" icon={<X aria-hidden />} onClick={() => game.shut()}>{choice.of === "chart" ? "Not now" : "Close"}<Key pad="B" /></Button>
        : waits
        ? <Button size="sm" aria-pressed={hurry} variant={hurry ? "primary" : "secondary"} icon={<FastForward aria-hidden />} onClick={() => game.hurry(!hurry)}>Faster<Key pad="Y" /></Button>
        : <Button size="sm" aria-pressed={auto} variant={auto ? "primary" : "secondary"} icon={auto ? <Hand aria-hidden /> : <Navigation aria-hidden />} onClick={() => game.setAuto(!auto)}>{auto ? "My turn" : "Show me"}<Key pad="X" /></Button>}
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
  const pad = useByPad();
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
      {pad && said && <span className="aboard-press-key"><Key pad="A" /></span>}
    </div>
  );
}

/** Nobody needs the billionth of a metre, and what reads it out can't say one. */
const tidy = (value: number) => Number(value.toFixed(2));
/** The two figures that matter now. */
function Dials({ game, shown: { dials: of } }: { game: Game; shown: Shown }) {
  const room = useRoom();
  const needles = useRef<(GaugeHandle | null)[]>([]);
  const figures = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    let waited = 1;
    return game.each(({ trip, seconds }) => {
      if ((waited += seconds) < 0.1 && seconds) return;
      waited = 0;
      dials(trip).forEach(({ read, format }, index) => {
        const value = tidy(read(trip));
        needles.current[index]?.set(value);
        const figure = figures.current[index];
        if (figure && figure.textContent !== format(value)) figure.textContent = format(value);
      });
    });
  }, [game]);
  const now = game.trip();
  return (
    // Others, or the same for more of it: then they're made afresh.
    <div key={of} className="aboard-dials">
      {dials(now).map(({ name, unit, most, ticks, read, format, scale, zones }, index) => (
        <figure key={name}>
          {room === "desk" && <Gauge ref={(handle) => void (needles.current[index] = handle)} label={name} shape="half" size={112} max={most} ticks={ticks} minor={2} value={tidy(read(now))} format={format} scale={scale} zones={zones} mass={0.35} />}
          <figcaption className="apogee-reads"><span>{name}</span><b ref={(element) => void (figures.current[index] = element)}>{format(read(now))}</b><small>{unit}</small></figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Home, and what there is to show for it. */
function Home({ game, onAgain }: { game: Game; onAgain: () => void }) {
  const book = useBook();
  const { world, best, known } = game.trip();
  const title = useRef<HTMLParagraphElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <div className="aboard-home">
      <div className="min-w-0">
        <p ref={title} tabIndex={-1} className="apogee-say text-ink outline-none">You’ve been to {known > 2 ? `${known - 1} worlds` : called(world)}.</p>
        <p className="apogee-why">{known > 1 ? `And Wren knows the way to ${called(worldOf(known - 1))}.` : "Your footprints are still up there. There’s nothing to blow them away."}</p>
      </div>
      <Facts layout="grid" className="aboard-facts" items={[
        { label: "Rocks found", value: String(book.found.length) },
        { label: "Highest jump", value: best || book.best ? `${(best || book.best).toFixed(1)} m` : "None" },
        { label: "Softest landing", value: book.softest === null ? "The computer’s" : `${book.softest.toFixed(1)} m/s` },
        book.friends.length ? { label: "Friends", value: String(book.friends.length) } : { label: "Times there", value: String(Math.max(1, book.trips)) },
      ]} />
      <div className="aboard-again">
        <Button onClick={() => game.start()}>Go again</Button>
        <Button data-first="" variant="primary" onClick={onAgain}>Launch another rocket</Button>
      </div>
    </div>
  );
}
