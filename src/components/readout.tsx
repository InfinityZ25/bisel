"use client";

import { memo, useEffect, useImperativeHandle, useRef, useState, type ComponentProps, type ReactNode, type Ref } from "react";

import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import type { LampTone } from "../lib/instruments.js";
import { reword } from "../lib/reword.js";

export type ReadoutHandle = {
  /** Shows something else without drawing the page again: a stopwatch, a price that never stands still. */
  set: (text: string | number) => void;
};

type Look = "led" | "flip" | "nixie" | "dot";

export type ReadoutProps = Omit<ComponentProps<"span">, "ref" | "children"> & {
  ref?: Ref<ReadoutHandle>;
  /** Already formatted: "12:45", "1,240", "PLATFORM 4". */
  children: string | number;
  /** "led" has seven segments, printed on a grey glass by day. "flip" is cards that fall, "nixie" glowing wire, and "dot" a board of points, which can also write. */
  look?: Look;
  /** How tall it is, in pixels or as CSS writes it. */
  size?: number | string;
  /** How many figures there's room for. The ones to spare stay dark, or blank, at the start. */
  places?: number;
  tone?: LampTone;
  /** Without the window round it, to set it into something of your own. */
  bare?: boolean;
  /** When a figure changes. With cards, each time one lands: for a clack. Several at once are one. */
  onTurn?: () => void;
};

/* ---- Seven segments, cut at 45 degrees where they meet ---- */
const [W, H, T, GAP] = [54, 100, 10.5, 1.5];
const [M, R] = [H / 2, T / 2];
const flat = (points: number[][]) => `M${points.map((point) => point.join(" ")).join("L")}Z`;
const mirrored = (points: number[][], x: boolean, y: boolean) => flat(points.map(([px, py]) => [x ? W - px : px, y ? H - py : py]));
const across = [[GAP, 0], [W - GAP, 0], [W - T - GAP, T], [T + GAP, T]];
const upright = [[0, GAP], [T, T + GAP], [T, M - R - GAP], [R, M - GAP], [0, M - GAP]];
const middle = [[R + GAP, M], [T + GAP, M - R], [W - T - GAP, M - R], [W - R - GAP, M], [W - T - GAP, M + R], [T + GAP, M + R]];
const segments = [flat(across), mirrored(upright, true, false), mirrored(upright, true, true), mirrored(across, false, true), mirrored(upright, false, true), flat(upright), flat(middle)];
/** Tables kept as text: a letter, then what's drawn for it. */
const table = (text: string, long: number) => new Map(Array.from({ length: text.length / long }, (_, index) => [text[index * long], text.slice(index * long + 1, (index + 1) * long)]));
/** Which segments are lit for each letter, in hexadecimal. */
const lit7 = table("03f10625b34f46656d67d70787f96fA77B7cC39D5eE79F71G3dH76I06J1eL38N54O5cP73R50S6dT78U3eY6e-40_08°63 00", 3);
const drawSeven = (char: string) => segments.filter((_, index) => (parseInt(lit7.get(char) ?? "0", 16) >> index) & 1).join("");

/* ---- Points, five across and seven down: a row is a figure in base 32 ---- */
const glyphs = table("0ehjlphe14c4444e2eh1248v3v2421he426aiv225vgu11he668guhhe7v1248888ehhehhe9ehhf12cAehhvhhhBuhhuhhuCehggghe" + "DsihhhisEvgguggvFvggugggGehgnhhfHhhhvhhhIe44444eJ72222icKhikokihLggggggvMhrllhhhNhhpljhhOehhhhhePuhhugggQehhhlidRuhhukih" + "Sfgge11uTv444444UhhhhhheVhhhhha4WhhhlllaXhha4ahhYhhha444Zv1248gv-000e000+044v440%op248j3$4fke5u4€69s8s96°ciic000/01248g0:0cc0cc0.00000cc,0000c48", 8);
const drawPoints = (char: string, down = 0) => [...(glyphs.get(char) ?? "")].map((row, y) => [16, 8, 4, 2, 1].map((bit, x) => (parseInt(row, 32) & bit ? `M${x - (isMark(char) ? 0.5 : -0.5)} ${y + 0.5 + down}h0` : "")).join("")).join("");

const isMark = (char: string) => char === ":" || char === "." || char === ",";
/** What two texts have in common when one can turn into the other figure by figure. */
const formOf = (text: string) => text.replace(/[^:.,]/g, "0");
/** As the look can write it: seven segments and points have capitals only, and no accents. */
const written = (text: string, look: Look, places: number) => {
  const plain = look === "led" || look === "dot" ? text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase() : text;
  const spare = places - plain.replace(/[:.,]/g, "").length;
  return " ".repeat(Math.max(0, spare)) + plain.replace(/\s/g, " ");
};

/* ---- How each look goes from one figure to another ---- */
type Turn = (cell: Element, from: string, to: string, quiet: boolean, land: () => void) => void;

const fade = (element: Element, from: number, to: number, duration: number) => element.animate({ opacity: [from, to] }, { duration, easing: "ease-out" });

/** It falls as a card does: slowly at first, then it slaps down and gives a little. */
const FALL = "linear(0, 0.012 8%, 0.05 16%, 0.115 24%, 0.21 32%, 0.33 40%, 0.48 48%, 0.66 56%, 0.86 64%, 1 69%, 0.972 74%, 0.963 78%, 0.975 83%, 1 88%, 0.994 93%, 1)";
/** How much of that is over when it hits the ones below. */
const LANDS = 0.69;
const falling = new WeakMap<Element, { at: string; goal: string; motions: Animation[]; land: () => void }>();
/** The next card on the way: through the figures between, whichever way is shorter. */
const nextCard = (at: string, goal: string) => {
  if (!/\d/.test(at) || !/\d/.test(goal)) return { next: goal, left: 1 };
  const up = (Number(goal) - Number(at) + 10) % 10;
  return { next: String((Number(at) + (up <= 5 ? 1 : 9)) % 10), left: Math.min(up, 10 - up) };
};
function fall(cell: Element) {
  const it = falling.get(cell)!;
  const [top, bottom, front, back] = cell.getElementsByTagName("b");
  const leaf = cell.lastElementChild as HTMLElement;
  const rest = () => {
    reword(top, it.at);
    reword(bottom, it.at);
    leaf.hidden = true;
    it.motions = [];
  };
  if (it.at === it.goal) return rest();
  const { next, left } = nextCard(it.at, it.goal);
  for (const card of [bottom, front]) reword(card, it.at);
  for (const card of [top, back]) reword(card, next);
  leaf.hidden = false;
  // Several to go: they come quicker, and only the last one is seen to land.
  const timing = { duration: left > 1 ? 105 : 460, easing: left > 1 ? "ease-in" : FALL };
  const shade = (element: Element | null, frames: Keyframe[]) => element!.animate(frames, timing);
  it.motions = [
    leaf.animate({ transform: ["rotateX(0deg)", "rotateX(-180deg)"] }, timing),
    shade(front.nextElementSibling, [{ opacity: 0 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0.75 }]),
    shade(back.nextElementSibling, [{ opacity: 0.8 }, { opacity: 0.8, offset: 0.5 }, { opacity: 0 }]),
    shade(bottom.nextElementSibling, [{ opacity: 0 }, { opacity: 0.9, offset: 0.55 }, { opacity: 0.9 }]),
  ];
  if (left === 1) {
    // One with nothing in it, that ends as the card lands, and never if it's taken back before.
    const landing = leaf.animate(null, timing.duration * LANDS);
    landing.onfinish = it.land;
    it.motions.push(landing);
  }
  it.motions[0].onfinish = () => {
    it.at = next;
    if (left > 1) it.land();
    fall(cell);
  };
}

const turns: Record<Look, Turn> = {
  led(cell, from, to, quiet) {
    const [, after, now] = cell.getElementsByTagName("path");
    if (!now) return reword(cell, to);
    after.setAttribute("d", quiet ? "" : drawSeven(from));
    now.setAttribute("d", drawSeven(to));
    // A segment that's put out takes a moment to go dark.
    if (!quiet) fade(after, 0.65, 0, 130);
  },
  flip(cell, from, to, quiet, land) {
    const it = falling.get(cell) ?? { at: from, goal: to, motions: [], land };
    falling.set(cell, it);
    Object.assign(it, { goal: to, land });
    if (quiet) {
      it.motions.forEach((motion) => motion.cancel());
      it.at = to;
      fall(cell);
    } else if (!it.motions.length) fall(cell);
  },
  nixie(cell, from, to, quiet) {
    const [after, now] = cell.getElementsByTagName("b");
    reword(after, quiet ? "" : from);
    reword(now, to);
    if (quiet) return;
    fade(after, 0.9, 0, 190);
    fade(now, 0.1, 1, 110);
  },
  dot(cell, from, to, quiet) {
    const path = cell.getElementsByTagName("path")[0];
    path.setAttribute("d", drawPoints(to) + (quiet ? "" : drawPoints(from, -8)));
    // Row by row, from point to point: there's nothing in between.
    if (!quiet) path.animate({ transform: ["translateY(8px)", "translateY(0px)"] }, { duration: 260, easing: "steps(8, jump-end)" });
  },
};

const half = (char: string) => <span data-half><b>{char}</b><i /></span>;
const cells: Record<Look, (char: string) => ReactNode> = {
  led: (char) => (!lit7.has(char) ? char : <svg viewBox={`-1 -1 ${W + 2} ${H + 2}`}><path d={segments.join("")} /><path /><path d={drawSeven(char)} /></svg>),
  flip: (char) => (isMark(char) ? char : <>{half(char)}{half(char)}<span hidden>{half(char)}{half(char)}</span></>),
  nixie: (char) => <>{/\d/.test(char) && <span>{"0123456789".split("").map((each) => <i key={each}>{each}</i>)}</span>}<b /><b>{char}</b></>,
  dot: (char) => <svg viewBox={`0 0 ${isMark(char) ? 3 : 6} 7`}><path d={drawPoints(char)} /></svg>,
};
/** Drawn once. From then on what it shows is changed in its place, without React. */
const Cell = memo(function Cell({ look, char }: { look: Look; char: string }) {
  return <span className="bisel-readout-cell" data-mark={isMark(char) ? char : undefined} data-char={char}>{cells[look](char)}</span>;
}, () => true);

/**
 * Figures as an instrument shows them: a clock, a score, a price. It turns the
 * way its kind does, figure by figure, and reads aloud as the text it is,
 * without a word each time it changes. In a sentence or a table, use Ticker.
 */
export function Readout({ ref, children, look = "led", size = 56, places = 0, tone = look === "nixie" ? "warn" : "accent", bare = false, onTurn, className, style, ...props }: ReadoutProps) {
  const [text, setText] = useState(String(children));
  const [given, setGiven] = useState(children);
  if (given !== children) {
    setGiven(children);
    setText(String(children));
  }
  const root = useRef<HTMLSpanElement>(null);
  const now = useRef(text);
  const at = useRef(Number.NEGATIVE_INFINITY);
  const spoken = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = () => {
    spoken.current = undefined;
    const words = root.current?.firstElementChild;
    if (words && words.textContent !== now.current) reword(words, now.current);
  };
  const heard = useRef<unknown>(null);
  const turn = useRef(onTurn);
  useIsomorphicLayoutEffect(() => {
    turn.current = onTurn;
  });
  const [land] = useState(() => () => {
    // What lands in one frame is heard as one.
    const frame = document.timeline.currentTime;
    if (heard.current === frame) return;
    heard.current = frame;
    turn.current?.();
  });
  const show = (next: string) => {
    now.current = next;
    // Changing many times a second there's no time to fall or to fade.
    const quiet = still() || performance.now() - at.current < 120;
    let turned = false;
    const chars = [...written(next, look, places)];
    [...(root.current?.getElementsByClassName("bisel-readout-cell") ?? [])].forEach((cell, index) => {
      const from = cell.getAttribute("data-char")!;
      if (from === chars[index]) return;
      turned = true;
      cell.setAttribute("data-char", chars[index]);
      turns[look](cell, from, chars[index], quiet, land);
    });
    if (!turned) return;
    at.current = performance.now();
    if (look !== "flip" || quiet) onTurn?.();
    spoken.current ??= setTimeout(say, 1000);
  };
  useIsomorphicLayoutEffect(() => {
    show(text);
    say();
  }, [text, children, look, places]);
  useEffect(() => () => clearTimeout(spoken.current), []);
  const latest = useRef(show);
  useIsomorphicLayoutEffect(() => {
    latest.current = show;
  });
  useImperativeHandle(ref, () => ({
    set(next) {
      const text = String(next);
      if (formOf(text) === formOf(now.current)) latest.current(text);
      else setText(text);
    },
  }), []);

  const chars = [...written(text, look, places)];
  return (
    <span
      ref={root}
      {...props}
      data-look={look}
      data-lamp={tone}
      data-bare={bare || undefined}
      className={cn("bisel-readout", className)}
      style={{ fontSize: size, ...style }}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden className="bisel-readout-row">
        {/* Counted from the end, so the units stay the units when there's a figure more. */}
        {chars.map((char, index) => <Cell key={`${look}${isMark(char) ? char : ""}${chars.length - index}`} look={look} char={char} />)}
      </span>
    </span>
  );
}
