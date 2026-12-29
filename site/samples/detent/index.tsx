/* Detent: three machines on a bench, to be taken hold of. What you see is worked out from how each one works, and nothing is played back. */
import { IconButton, Segmented, SoundToggle, prefersReducedMotion } from "@bisel/react";
import { ArrowDownToDot, RotateCcw, RotateCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { reword } from "../../../src/lib/reword.js";
import { SampleFrame } from "../../parts/sample.js";
import { about, isName, names } from "./about.js";
import type { Bench } from "./bench.js";
import css from "./detent.css?inline";
import type { Name } from "./machine.js";
import { Panel, first, slowerOf, type Settings } from "./panel.js";

type Place = { name: Name; part: string | null };
/** #gear is the gear, and #gear/cup its cup from near by. */
const placeIn = (hash: string): Place | null => {
  const [name, part] = hash.slice(1).split("/");
  if (!isName(name)) return null;
  return { name, part: about[name].parts.some(({ id }) => id === part) ? part : null };
};
const hashOf = ({ name, part }: Place) => `#${name}${part ? `/${part}` : ""}`;
/** What a press on it, or the space bar, does to each. */
const main = (name: Name, { held, apart }: Settings): Partial<Settings> | null => ({ watch: { held: !held }, gear: { apart: apart > 50 ? 0 : 100 }, ball: null })[name];

export default function Detent() {
  const [canvas, stage, column, figures, told] = [useRef<HTMLCanvasElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDListElement>(null), useRef<HTMLParagraphElement>(null)];
  const [bench, setBench] = useState<Bench | null>(null);
  const [place, setPlace] = useState<Place>({ name: "watch", part: null });
  const [settings, setSettings] = useState(first);
  const [above, setAbove] = useState(false);
  const { name, part } = place;
  const change = useCallback((next: Partial<Settings>) => setSettings((now) => ({ ...now, ...next })), []);

  useEffect(() => {
    const read = () => {
      const next = placeIn(location.hash);
      if (next) setPlace(next);
    };
    read();
    // Whoever has asked for less motion finds all three standing still. What they start themselves, goes.
    if (prefersReducedMotion()) change({ held: true, motor: false, path: "hand" });
    addEventListener("popstate", read);
    addEventListener("hashchange", read);
    return () => {
      removeEventListener("popstate", read);
      removeEventListener("hashchange", read);
    };
  }, [change]);
  const go = (next: Place) => {
    if (next.name === name && next.part === part) return;
    setPlace(next);
    // Another machine is somewhere to come back from. A closer look isn't.
    history[next.name === name ? "replaceState" : "pushState"](history.state, "", hashOf(next));
  };

  useEffect(() => {
    let made: Bench | undefined;
    let gone = false;
    void import("./bench.js").then(({ makeBench }) => {
      if (gone) return;
      const written = new WeakMap<Element, string>();
      made = makeBench(canvas.current!, {
        onRead(now) {
          for (const line of figures.current?.querySelectorAll<HTMLElement>("[data-figure]") ?? []) {
            const words = now[line.dataset.figure!];
            if (words === undefined || written.get(line) === words) continue;
            written.set(line, words);
            reword(line, words);
          }
        },
        onHeld: (held) => change({ held }),
        onMotor: (motor) => change({ motor }),
        onPath: (path) => change({ path }),
      });
      setBench(made);
    });
    return () => {
      gone = true;
      made?.stop();
    };
  }, [change]);

  // How much of the bench there is to see, whatever lies over it.
  useEffect(() => {
    const [room, side] = [stage.current!, column.current!];
    if (!bench) return;
    const fit = () => {
      const [box, panel] = [room.getBoundingClientRect(), side.getBoundingClientRect()];
      const beside = Math.max(0, box.right - panel.left) * Number(panel.top < box.bottom - 1);
      room.style.setProperty("--aside", `${beside}px`);
      const small = Math.min(box.width - beside, box.height) < 420;
      const edge = small ? 14 : 36;
      // Beside the panel what's pressed is in the corners, where no machine reaches. Over it, it's in a row.
      const [top, bottom, left] = beside ? (small ? [18, 14, 84] : [64, 48, edge]) : [64, 62, edge];
      bench.fit(box.width, box.height, { top, right: beside + edge, bottom, left });
    };
    const sized = new ResizeObserver(fit);
    sized.observe(room);
    fit();
    return () => sized.disconnect();
  }, [bench]);

  useEffect(() => {
    bench?.show(name);
    setAbove(false);
  }, [bench, name]);
  useEffect(() => bench?.look(about[name].parts.find(({ id }) => id === part) ?? null), [bench, name, part]);
  const { held, slowed, wound, motor, apart, path, steepest } = settings;
  useEffect(() => bench?.set("watch", { held }), [bench, held]);
  useEffect(() => bench?.set("watch", { slowed: slowerOf(slowed), wound: wound / 100 }), [bench, slowed, wound]);
  useEffect(() => bench?.set("gear", { motor, apart: apart / 100 }), [bench, motor, apart]);
  useEffect(() => bench?.set("ball", { path, steepest }), [bench, path, steepest]);

  const tell = (words: string) => told.current && reword(told.current, words);
  const { alt } = about[name];
  return (
    <SampleFrame slug="detent" app>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <main id="bisel-main" tabIndex={-1} className="detent outline-none">
        <div className="detent-room">
          <div ref={stage} className="detent-stage">
            <canvas
              ref={canvas}
              role="application"
              tabIndex={0}
              aria-label={alt}
              className="detent-canvas"
              onKeyDown={(event) => {
                if (event.metaKey || event.ctrlKey || event.altKey) return;
                if (event.key === "Escape" && part) go({ name, part: null });
                else if (event.key === " " || event.key === "Enter") {
                  if (event.repeat) return;
                  const next = main(name, settings);
                  if (next) change(next);
                  else bench?.knock();
                  tell({ watch: held ? "Let go" : "Held", gear: apart > 50 ? "Going back together" : "Coming apart", ball: "Knocked, and caught again" }[name]);
                } else {
                  const words = bench?.key(event.key, event.shiftKey);
                  if (!words) return;
                  tell(words);
                }
                event.preventDefault();
              }}
            />
            <i aria-hidden className="detent-focus" />
            {bench && !bench.draws && <p className="detent-blind text-body text-ink-2">This browser can’t draw it. Everything beside it still works, and so do the figures.</p>}
            <div className="detent-which">
              <Segmented label="Machine" value={name} onValueChange={(next) => go({ name: next, part: null })} options={names.map((value) => ({ value, label: about[value].short }))} />
            </div>
            <div className="detent-tools">
              <IconButton variant="secondary" label="Turn it left" onClick={() => bench?.turn({ around: -45 })}><RotateCw aria-hidden /></IconButton>
              <IconButton variant="secondary" label="Turn it right" onClick={() => bench?.turn({ around: 45 })}><RotateCcw aria-hidden /></IconButton>
              <IconButton variant="secondary" label="From above" pressed={above} onClick={() => { setAbove(!above); bench?.turn({ above: above ? null : 86 }); }}><ArrowDownToDot aria-hidden /></IconButton>
              <SoundToggle />
            </div>
            <p ref={told} role="status" className="sr-only" />
          </div>
          <div ref={column} className="detent-column">
            <Panel name={name} settings={settings} onSettings={change} onKnock={() => bench?.knock()} part={part} onPart={(next) => go({ name, part: next })} figures={figures} />
          </div>
        </div>
      </main>
    </SampleFrame>
  );
}
