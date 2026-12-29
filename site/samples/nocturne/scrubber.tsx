import { followPress, sound, touch, useRelease } from "@bisel/react";
import { useEffect, useRef, type PointerEvent } from "react";

import { useProjector, useTick } from "./booth.js";
import { clock, filmOf } from "./films.js";
import { handOn } from "./hand.js";
import { chapterAt, reels, type ReelId } from "./reels.js";
import { ACROSS, type Scene } from "./scenes/kit.js";
import { threaded } from "./thread.js";

/** Its length, in the smallest steps it's shown to move by. */
const STEPS = 2400;
/** This near to where a chapter begins, in pixels, that's what's meant. */
const NEAR = 9;

type Hand = { clientX: number; clientY: number };

/** The length of the film, cut where its chapters are, and over it a look at wherever you point. */
export function Scrubber({ film, onHold }: { film: ReelId; /** Somebody has hold of it, or has let go. */ onHold?: (holding: boolean) => void }) {
  const projector = useProjector();
  const { chapters } = reels[film];
  const { long, title } = filmOf(film);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const look = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLCanvasElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const release = useRelease();
  const state = useRef({ held: false, snapped: -1, scene: null as Scene | null, frame: 0, at: 0, shown: -1 });

  const ends = chapters.map((_, index) => chapters[index + 1]?.from ?? long);
  const show = (second: number) => {
    // In steps too small to be seen: a film that lasts minutes moves it by a fraction of a pixel a frame, which is nothing to write down.
    const at = Math.round((second / long) * STEPS) * (long / STEPS);
    if (at === state.current.shown) return;
    state.current.shown = at;
    const fills = root.current!.querySelectorAll<HTMLElement>(".noct-reel-fill");
    chapters.forEach(({ from }, index) => {
      const drawn = `scaleX(${Math.min(1, Math.max(0, (at - from) / (ends[index] - from))).toFixed(4)})`;
      if (fills[index].style.transform !== drawn) fills[index].style.transform = drawn;
    });
    knob.current!.style.transform = `translateX(${((at / long) * 100).toFixed(3)}%)`;
    if (input.current && Math.abs(Number(input.current.value) - at) >= 0.5) {
      input.current.value = String(at);
      input.current.setAttribute("aria-valuetext", `${clock(at)} of ${clock(long)}, ${chapters[chapterAt(chapters, at)].name}`);
    }
  };
  useTick((at) => !state.current.held && show(at));
  useEffect(() => {
    let gone = false;
    void threaded(film, 1)?.then((scene) => !gone && (state.current.scene = scene));
    return () => void (gone = true);
  }, [film]);

  /** Which second is under the pointer, and whether that's where a chapter begins. */
  const under = (hand: Hand) => {
    const { x, width } = handOn(root.current!, hand);
    const at = Math.min(long, Math.max(0, (x / width) * long));
    const near = chapters.findIndex(({ from }) => Math.abs(from - at) * (width / long) < NEAR);
    return { at: near >= 0 ? chapters[near].from : at, near, width };
  };
  const peek = (hand: Hand) => {
    const { at, near, width } = under(hand);
    const { current: now } = state;
    if (near !== now.snapped) {
      now.snapped = near;
      if (near >= 0 && now.held) {
        sound("detent", { volume: 0.5, pitch: near });
        touch("tick");
      }
    }
    const card = look.current!;
    card.toggleAttribute("data-on", true);
    card.toggleAttribute("data-snapped", near >= 0);
    const half = card.offsetWidth / 2;
    const middle = (at / long) * width;
    card.style.transform = `translateX(${Math.max(-8, Math.min(width - half * 2 + 8, middle - half))}px)`;
    words.current!.textContent = `${chapters[chapterAt(chapters, at)].name} · ${clock(at)}`;
    now.at = at;
    // One small picture a frame, however many times the hand has moved.
    now.frame ||= requestAnimationFrame(() => {
      now.frame = 0;
      const pen = picture.current?.getContext("2d");
      if (!pen || !now.scene) return;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      const size = picture.current!.width / ACROSS;
      pen.scale(size, size);
      // A little into it: a chapter begins in the dark.
      now.scene(pen, Math.min(long, now.at + (now.snapped >= 0 ? 2.5 : 0)));
    });
    return at;
  };
  const hide = () => look.current!.toggleAttribute("data-on", false);
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button) return;
    event.preventDefault();
    input.current!.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    const { current: now } = state;
    now.held = true;
    root.current!.toggleAttribute("data-held", true);
    onHold?.(true);
    show(peek(event));
    release.current?.();
    release.current = followPress(event, (move) => show(peek(move)), (up) => {
      release.current?.();
      release.current = null;
      now.held = false;
      root.current?.toggleAttribute("data-held", false);
      onHold?.(false);
      if (up.type === "pointerup") projector.seek(now.at);
      show(projector.at);
      if (up.pointerType !== "mouse") hide();
      // Let go of, it's the room the keys are for.
      root.current?.closest<HTMLElement>(".noct-room")?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    });
  };

  return (
    <div ref={root} dir="ltr" className="noct-reel" onPointerDown={press} onPointerMove={(event) => event.pointerType === "mouse" && !state.current.held && peek(event)} onPointerLeave={() => !state.current.held && hide()}>
      <div aria-hidden className="noct-reel-track">{chapters.map(({ from }, index) => <span key={from} className="noct-reel-part" style={{ flexGrow: ends[index] - from }}><span className="noct-reel-fill" /></span>)}</div>
      <input
        ref={input}
        type="range"
        aria-label={`Where you are in ${title}`}
        min={0}
        max={long}
        step={1}
        defaultValue={0}
        onChange={(event) => projector.seek(Number(event.target.value))}
        onKeyDown={(event) => {
          const { key } = event;
          const here = chapterAt(chapters, projector.at);
          const to = key === "PageUp" ? chapters[here + 1]?.from : key === "PageDown" ? chapters[projector.at - chapters[here].from > 3 ? here : Math.max(0, here - 1)].from : undefined;
          if (to === undefined) return;
          event.preventDefault();
          event.stopPropagation();
          projector.seek(to);
        }}
      />
      <span ref={knob} aria-hidden className="noct-reel-rail"><span className="noct-reel-knob" /></span>
      <div ref={look} aria-hidden className="noct-look"><canvas ref={picture} width={400} height={200} /><span ref={words} /></div>
    </div>
  );
}
