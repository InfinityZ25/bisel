import { Segmented, toast } from "@bisel/react";
import { LayoutGrid, SlidersVertical } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { SampleFrame } from "../../parts/sample.js";
import { tracks, type Slot, type Step } from "./data.js";
import { Desk, Output } from "./desk.js";
import { makeEngine, type Engine, type Heard, type Levels } from "./engine.js";
import { reachedByKey, still } from "./hand.js";
import { change, shown, start } from "./machine.js";
import { hush } from "./note.js";
import { Steps } from "./steps.js";
import { Transport } from "./strip.js";
import css from "./studio.css?inline";

/** On a phone the steps and the desk take turns, and each has an address. */
const useView = () => useSyncExternalStore((changed) => (addEventListener("hashchange", changed), () => removeEventListener("hashchange", changed)), () => (location.hash === "#desk" ? "desk" : "steps"), () => "steps");
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** As hard as a sound is hit by hand. */
const BY_HAND = 0.9;

export default function Studio() {
  const [machine, dispatch] = useReducer(change, start);
  const pattern = shown(machine);
  const { patterns, channels, master, selected, waiting, playing } = machine;
  const view = useView();
  const [page, setPage] = useState(0);
  /** A phone's pages slide, unless it's a key that turns them. */
  const quietly = () => root.current?.toggleAttribute("data-still", still());
  const turn = (to: number) => {
    quietly();
    setPage(to);
  };
  const root = useRef<HTMLElement>(null);
  const engine = useRef<Engine>(null);
  const latest = useRef({ machine, page });
  useBeforePaint(() => {
    latest.current = { machine, page };
  });

  /** The keys change in a wave from the left. */
  const wave = useCallback((change: () => void) => {
    const element = root.current;
    hush();
    if (element && !still()) {
      element.dataset.wave = "";
      clearTimeout(waving.current);
      waving.current = window.setTimeout(() => delete element.dataset.wave, 700);
    }
    change();
  }, []);
  const waving = useRef(0);

  useBeforePaint(() => {
    const made = makeEngine(tracks, {
      onStep: (heard) => {
        // Shown in the same frame as it's heard, not in the next.
        if (heard.slot !== latest.current.machine.slot) wave(() => flushSync(() => dispatch({ type: "show", slot: heard.slot })));
        light(root.current, heard);
      },
      onLevels: (levels) => draw(root.current, levels),
    });
    engine.current = made;
    // On a phone it's the finger going up that lets a page make a sound.
    addEventListener("pointerup", made.unlock);
    addEventListener("click", made.unlock);
    return () => {
      removeEventListener("pointerup", made.unlock);
      removeEventListener("click", made.unlock);
      made.close();
    };
  }, [wave]);
  useBeforePaint(() => engine.current?.load(patterns), [patterns]);
  useBeforePaint(() => engine.current?.mix(channels, master), [channels, master]);

  const onPlay = () => {
    if (playing) {
      engine.current?.stop();
      light(root.current, null);
      // One that was waiting comes in now.
      if (waiting) wave(() => dispatch({ type: "play", on: false }));
      else dispatch({ type: "play", on: false });
    } else {
      engine.current?.play(machine.slot);
      dispatch({ type: "play", on: true });
    }
  };
  const onPattern = (slot: Slot) => {
    if (!playing) return wave(() => dispatch({ type: "show", slot }));
    const to = slot === machine.slot ? null : slot;
    engine.current?.queue(to);
    dispatch({ type: "wait", slot: to });
  };
  const put = (slot: Slot, tracks: Step[][]) => wave(() => dispatch({ type: "steps", slot, tracks }));
  const onClear = () => {
    const { slot, name, tracks: before } = pattern;
    if (before.every((steps) => steps.every((step) => !step))) return;
    put(slot, before.map((steps) => steps.map(() => 0)));
    toast(`${name} cleared`, { action: { label: "Undo", onSelect: () => put(slot, before) } });
  };
  const onHit = useCallback((track: number) => {
    dispatch({ type: "select", track });
    engine.current?.hit(track, BY_HAND);
    glow(root.current, track, BY_HAND);
  }, []);
  const onTry = useCallback((track: number, hard: number) => {
    // While it plays, the bar will say soon enough.
    if (latest.current.machine.playing) return;
    engine.current?.hit(track, hard);
    glow(root.current, track, hard);
  }, []);

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useBeforePaint(() => {
    keys.current = (event) => {
      const at = document.activeElement as HTMLElement | null;
      if (event.defaultPrevented || at?.matches("input[type=text], textarea, select")) return;
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === "z") {
        event.preventDefault();
        return dispatch({ type: event.shiftKey ? "redo" : "undo" });
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const focused = at?.closest<HTMLElement>("[data-key]");
      if (key === " ") {
        // A button that was reached with the keyboard keeps its Space. One left behind by the mouse doesn't.
        if (!focused && reachedByKey() && at?.matches("button, a, [role=radio]")) return;
        event.preventDefault();
        return event.repeat ? undefined : onPlay();
      }
      if (event.repeat) return;
      const track = focused ? Number(focused.dataset.key!.split("-")[0]) : selected;
      if (/^[1-8]$/.test(key)) onHit(Number(key) - 1);
      else if (/^[a-d]$/.test(key)) onPattern(key as Slot);
      else if (key === "m") dispatch({ type: "channel", track, to: { mute: !channels[track].mute } });
      else if (key === "s") dispatch({ type: "channel", track, to: { solo: !channels[track].solo } });
      else if (key.startsWith("arrow") && (!at || at === document.body || at.matches("main, [popover]"))) {
        event.preventDefault();
        root.current?.querySelector<HTMLElement>("[data-key][tabindex='0']")?.focus({ preventScroll: true });
      }
    };
  });
  useEffect(() => {
    const down = (event: KeyboardEvent) => keys.current(event);
    // Some browsers press a button as Space comes up, whatever was said when it went down.
    const up = (event: KeyboardEvent) => event.key === " " && (event.target as Element).matches?.("[data-key]") && event.preventDefault();
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, []);

  return (
    <SampleFrame slug="studio" app>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <main ref={root} id="bisel-main" tabIndex={-1} data-view={view} data-still="" data-playing={playing || undefined} className="sixteen outline-none">
        <div className="sixteen-face">
          <Transport {...{ patterns, pattern, waiting, playing, onPlay, onPattern, onClear, dispatch }} canUndo={machine.past[pattern.slot].length > 0} onUndo={() => wave(() => dispatch({ type: "undo" }))} />
          <Steps {...{ pattern, channels, selected, page, dispatch, onTry, onHit }} onPage={turn} />
          <Desk {...{ channels, master, selected, dispatch, onHit }} />
          <Segmented
            label="Steps shown"
            value={String(page)}
            onValueChange={(to) => turn(Number(to))}
            full
            className="sixteen-pages md:hidden"
            options={[0, 1].map((half) => ({ value: String(half), name: half ? "Steps 9 to 16" : "Steps 1 to 8", label: <span aria-hidden className="flex items-center gap-[3px]"><span className="me-1.5 text-caption tabular-nums">{half ? "9–16" : "1–8"}</span>{Array.from({ length: 8 }, (_, step) => <span key={step} data-col={half * 8 + step} className="sixteen-dot" />)}</span> }))}
          />
          <Output master={master} dispatch={dispatch} className="sixteen-output md:hidden" />
          <Segmented
            label="View"
            value={view}
            onValueChange={(to) => {
              quietly();
              location.hash = to;
            }}
            full
            size="lg"
            className="sixteen-views md:hidden"
            options={[{ value: "steps", label: "Steps", icon: <LayoutGrid aria-hidden /> }, { value: "desk", label: "Desk", icon: <SlidersVertical aria-hidden /> }]}
          />
        </div>
      </main>
    </SampleFrame>
  );
}

/* What follows is drawn straight on the page, on the audio's clock: React would be asked eight times a second for a lamp. */

/** Lights the column that's being heard, and the lamps of what's hit in it. */
function light(root: HTMLElement | null, heard: Heard | null) {
  if (!root) return;
  root.querySelectorAll("[data-now]").forEach((each) => each.removeAttribute("data-now"));
  if (!heard) return delete root.dataset.odd;
  root.querySelectorAll(`[data-col="${heard.step}"], [data-beat="${Math.floor(heard.step / 4)}"]`).forEach((each) => each.setAttribute("data-now", ""));
  root.toggleAttribute("data-odd", Math.floor(heard.step / 2) % 2 === 1);
  heard.hits.forEach((hard, track) => hard && glow(root, track, hard));
}

function glow(root: HTMLElement | null, track: number, hard: number) {
  root?.querySelector(`[data-lamp="${track}"]`)?.animate([{ opacity: 0.25 + hard * 0.75 }, { opacity: 0 }], { duration: 320, easing: "cubic-bezier(0.2, 0.6, 0.4, 1)", pseudoElement: "::after" });
}

function draw(root: HTMLElement | null, { strips, master }: Levels) {
  const set = (name: string | number, level: number) => root?.querySelector<HTMLElement>(`[data-meter="${name}"]`)?.style.setProperty("--level", level.toFixed(3));
  strips.forEach((level, index) => set(index, level));
  set("left", master[0]);
  set("right", master[1]);
}
