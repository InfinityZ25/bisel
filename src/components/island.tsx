"use client";

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { useBottomBar } from "../lib/bottom.js";
import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { neckBetween, outline, type Body } from "../lib/drop.js";
import * as say from "../lib/say.js";
import { still } from "../lib/flip.js";
import { useDrawn, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { focusByHand, followPress, useRelease } from "../lib/press.js";
import { onSize } from "../lib/size.js";
import { createSpring, project, rubberband, velocityTracker, type Spring } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";
import { lampColor, type LightTone } from "../lib/tone.js";

import { useWords } from "./provider.js";

/** Room round the shape inside its box, for the ring of the focus. */
const EDGE = 8;
/** Between the pill and the drop, at rest. */
const APART = 8;
/** How round the neck between them is while there is one, and how thin it gets before it breaks. */
const [NECK, DRY, THIN] = [11, 1.5, 0.7];
const PRESSABLE = "button, a[href], input, select, textarea, label, [role=slider], [data-island-still]";
const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), [tabindex='0']";
const islandWords = { moreItems: say.moreItems };

type Kind = "pill" | "drop" | "card";
type Face = { element: HTMLElement; of: string; kind: Kind; width: number; height: number };
/** Something in a face, and where in it. */
type Spot = { face: Face; at: DOMRect };
type Offset = { x: number; y: number; width: number };
type Piece = { of: string; name: string; was: HTMLElement; is: HTMLElement; made: HTMLElement; copy: HTMLElement; text: string; wide: number; tall: number; from: Spot; to: Spot; off: Offset | null; now: Offset };
type Shapes = { a: Body; b: Body | null; drop: Body };
type Going = { id: string; dom: string; priority: number; since: number; label: string; card: boolean; urgent: boolean; tone?: LightTone };
type Parts = { stage: HTMLElement; body: HTMLElement; rim: HTMLElement; edges: HTMLElement | null; ring: HTMLElement; more: HTMLElement; under: HTMLElement; shades: HTMLElement[]; casts: HTMLElement[]; panes: HTMLElement[] };
type Wanted = { lead: string | null; second: string | null; open: boolean; waiting: number };

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** From 0 to 1 while the value goes from one to the other, and gently at both ends. */
const ramp = (value: number, from: number, to: number) => {
  const far = between((value - from) / (to - from), 0, 1);
  return far * far * (3 - 2 * far);
};
/** What it has to do sideways is done early. */
const early = (far: number) => 1 - (1 - far) ** 2;

/** Where an element is inside its face, leaving out any motion of its own. */
function placeIn(element: HTMLElement, face: HTMLElement) {
  let [x, y] = [0, 0];
  for (let at: HTMLElement | null = element; at && at !== face; at = at.offsetParent as HTMLElement | null) [x, y] = [x + at.offsetLeft, y + at.offsetTop];
  return new DOMRect(x, y, element.offsetWidth, element.offsetHeight);
}

/** Which face of an activity is showing. */
const kindOf = (id: string, { lead, second, open }: Wanted): Kind | null => (id === lead ? (open ? "card" : "pill") : id === second && !open ? "drop" : null);

/**
 * The shape itself. Seven numbers on springs, one line drawn round them on each
 * frame, and what's in it moved to where the line is: nothing on the page is
 * laid out again while it changes. The words come and go by how far the shape
 * has got and not by a clock, so held half-way they're half-way too.
 */
function makeShape({ stage, body, rim, edges, ring, more, under, shades, casts, panes }: Parts, { bottom, contained, onSplit }: { bottom: boolean; contained: boolean; onSplit: () => void }) {
  const springs = (count: number, precision: number) => Array.from({ length: count }, () => createSpring(0, () => {}, precision));
  const [width, height, aside, gap, dropWidth, neck, tail] = springs(7, 0.1);
  /** How far in the words are of whatever has just got the pill, and the drop. And how much is left of a jump in what travels. */
  const [arrived, turned, loose] = springs(3, 0.004);
  const all = [width, height, aside, gap, dropWidth, neck, tail, arrived, turned, loose];
  let faces: Face[] = [];
  let pieces: Piece[] = [];
  let drawn = new Set<HTMLElement>();
  let [room, tall, pill, round, edge, mirrored, lively] = [0, 0, 36, 18, 1, false, 0];
  /** To which side the theme's own shadow falls. */
  let lean = 0;
  /** What it's heading for when nobody holds it: the pill's size and the card's. */
  let [small, large] = [{ width: 36, height: 36 }, { width: 0, height: 0 }];
  let wanted: Wanted = { lead: null, second: null, open: false, waiting: 0 };
  let [joined, held, tugged, seen, swell, focused] = [false, false, false, false, 0, null as Kind | null];
  let frame = 0;
  let stands = Infinity;

  const shapesNow = (): Shapes => {
    const [w, h] = [Math.max(8, width.value), Math.max(8, height.value)];
    const top = (tallness: number) => (bottom ? tall - EDGE - tallness : EDGE);
    const a = { x: room / 2 + aside.value - w / 2, y: top(h), w, h, r: Math.min(w / 2, h / 2, round * Math.min(1, 0.56 + h / 160)) };
    const wide = Math.max(pill, dropWidth.value);
    const r = Math.min(pill / 2, round);
    // Inside a card, whose corners are rounder, it stays clear of the corner. And one that opens grows over the drop, which stays where it stood.
    const tucked = Math.max(0, a.r - r) * (1 - ramp(gap.value, -wide, -wide * 0.4));
    const drop = { x: Math.min(a.x + w + gap.value - tucked, stands), y: top(pill), w: wide, h: pill, r };
    return { a, drop, b: (wanted.second && !wanted.open) || gap.value > 0.5 - wide ? drop : null };
  };
  const middle = (box: Body) => (mirrored ? room - box.x - box.w / 2 : box.x + box.w / 2);

  /** Pulled out longer than its card, the shape has the card hang in it. */
  const slack = (a: Body, tallness: number) => Math.max(0, a.h - tallness) * 0.4;
  /** How large a card this wide is drawn. */
  const shareOf = (a: Body, wide: number) => between(a.w / wide, 0.45, 1);
  /** How far it is from the pill to the card, across and down. */
  const opened = (a: Body) => {
    const [across, down] = [large.width - small.width, large.height - small.height];
    const [x, y] = [between((a.w - small.width) / across, 0, 1), between((a.h - small.height) / down, 0, 1)];
    if (Math.abs(across) < 24 && Math.abs(down) < 8) return { x: Number(wanted.open), y: Number(wanted.open) };
    return Math.abs(across) < 24 ? { x: y, y } : Math.abs(down) < 8 ? { x, y: x } : { x, y };
  };

  const draw = () => {
    if (wanted.second && !wanted.open && gap.target < 0 && !held && !tugged && height.value < pill * 2) part();
    const shapes = shapesNow();
    const { a, b } = shapes;
    const liquid = b && b.r > b.h / 2 - 0.5;
    const apart = b ? b.x - a.x - a.w : 0;
    if (b && liquid) {
      if (joined && apart > 0 && neckBetween(a, b, neck.value) < THIN) {
        // It breaks: each half keeps a point for a moment, and they spring apart by what held them together.
        joined = false;
        tail.jump(neck.value);
        tail.to(0, { response: 0.17, damping: 0.6 });
        if (gap.target > 0 && !tugged) {
          gap.to(gap.target, { damping: 0.5, response: 0.36, velocity: gap.velocity + 90 });
          width.to(width.target, { damping: 0.5, response: 0.32, velocity: width.velocity - 90 });
          onSplit();
        }
      } else if (!joined && apart < 3) {
        // Near enough to touch, they run together: from the thinnest neck there can be.
        joined = true;
        neck.jump(Math.max(0.4, apart / 2 + apart ** 2 / (8 * b.r) + 0.4));
        neck.to(NECK, { response: 0.2 });
      }
    }
    const drops = { a, b, neck: joined && liquid ? neck.value : 0, tail: tail.value, mirror: mirrored ? room : undefined };
    const line = outline(drops);
    const inside = outline(drops, edge);
    rim.style.clipPath = `path("${line}")`;
    body.style.clipPath = `path("${inside}")`;
    if (edges) {
      edges.style.clipPath = `path(evenodd, "${line} ${inside}")`;
      // Glass would show its own shadow through itself.
      under.style.clipPath = `path(evenodd, "M-99 -99H${room + 99}V${tall + 99}H-99Z ${line}")`;
    }
    if (focused) {
      const only = { a: focused === "drop" && b ? b : a, mirror: drops.mirror };
      ring.style.clipPath = `path(evenodd, "${outline(only, -4)} ${outline(only, -2)}")`;
    }
    ring.hidden = !focused;
    /** How much of the drop is out of the pill, and how much higher than a pill it stands. */
    const out = b ? between(1 + apart / (b.w * 0.7), 0, 1) : 0;
    const rise = between((a.h - pill) / 130, 0, 1);
    [a, b].forEach((box, index) => {
      const pane = panes[index]?.style;
      if (pane) {
        pane.visibility = box ? "visible" : "hidden";
        const sides = box ? [box.y, room - middle(box) - box.w / 2, tall - box.y - box.h, middle(box) - box.w / 2].map((side) => `${side.toFixed(2)}px`).join(" ") : "";
        // Inside something else with round corners Chrome lets the blur out of a clip, and keeps it only in an element's own corners.
        if (box) Object.assign(pane, contained ? { inset: sides, borderRadius: `${box.r.toFixed(2)}px` } : { clipPath: `inset(${sides} round ${box.r.toFixed(2)}px)` });
      }
      const { style } = shades[index];
      style.visibility = box ? "visible" : "hidden";
      // Taller stands higher: its shadow falls further and spreads more. It's always narrower than what casts it.
      if (box) {
        const [wide, high] = index ? [48, 48] : [120, 60];
        const [up, thin] = [index ? 0 : rise, 6 + (index ? 0 : rise * 14)];
        style.transform = `translate(${(middle(box) - wide / 2 + lean * (4 + up * 8)).toFixed(2)}px, ${(box.y + box.h / 2 - high / 2 + 4 + up * 9).toFixed(2)}px) scale(${((box.w - thin) / wide).toFixed(4)}, ${((box.h - thin / 2) / high).toFixed(4)})`;
        style.opacity = String((0.6 + 0.4 * up) * (index ? out : 1));
      }
    });
    // Always, whatever the look casts: one that begins to cast shows the shape's shadow at once, and not the box it's cut from.
    casts.forEach((cast, index) => {
      cast.style.clipPath = `path("${line}")`;
      cast.style.setProperty("--falls", ((2 + rise) * (index ? 2.6 : 1)).toFixed(2));
    });
    // Behind the drop, the edge of the next one.
    more.style.opacity = String(wanted.waiting > 1 && b ? ramp(out, 0.7, 1) : 0);
    if (b) Object.assign(more.style, { width: `${b.w}px`, height: `${b.h}px`, borderRadius: `${b.r}px`, translate: `${(middle(b) - b.w / 2 + (mirrored ? -1 : 1) * (b.w * 0.08 + 4)).toFixed(2)}px ${b.y}px` });

    const opens = opened(a);
    for (const { element, of, kind, width, height } of faces) {
      const box = kind === "drop" ? b : a;
      if (!box) continue;
      const near = bottom ? box.y + box.h : box.y;
      const y = kind === "card" ? near + (bottom ? -height - slack(a, height) : slack(a, height)) : near + ((bottom ? -1 : 1) * Math.min(box.h, pill) - height) / 2;
      const { style } = element;
      style.translate = `${(middle(box) - width / 2).toFixed(2)}px ${y.toFixed(2)}px`;
      // A card is as wide as the shape is, so its edges never cut through words. Both ways at once: nothing is squashed.
      if (kind === "card") style.transform = `scale(${shareOf(a, width).toFixed(4)})`;
      if (!drawn.has(element)) continue;
      const come = ramp(kind === "drop" ? turned.value : arrived.value, 0.08, 0.92);
      // A card's words are a haze until what travels is out of their way, and then they're there. The pill's are gone by then, and the drop's have no room until it's out.
      const travels = kind === "card" && pieces.some((piece) => piece.of === of);
      const shows = come * (kind === "drop" ? out : kind === "pill" ? 1 - ramp(opens.x, 0.06, 0.42) : travels ? 0.3 * ramp(early(opens.x), 0.4, 0.75) + 0.7 * ramp(early(opens.x), 0.86, 0.99) : ramp(opens.x, 0.3, 0.8));
      style.opacity = shows.toFixed(3);
      style.visibility = shows < 0.004 ? "hidden" : "visible";
      style.filter = shows > 0.004 && shows < 0.996 ? `blur(${((1 - shows) * 8).toFixed(1)}px)` : "";
      if (kind !== "card") style.scale = (0.9 + 0.1 * come + (kind === "pill" ? 0.16 * opens.x : 0)).toFixed(4);
    }
    carry(shapes, opens);
  };

  /** Where something in a face is now, by its middle. */
  const whereIs = ({ face: { kind, width, height }, at }: Spot, { a, drop }: Shapes): Offset => {
    const box = kind === "drop" ? drop : a;
    const share = kind === "card" ? shareOf(a, width) : 1;
    const [near, way] = bottom ? [box.y + box.h, -1] : [box.y, 1];
    const down = at.y + at.height / 2;
    return {
      x: middle(box) + (at.x + at.width / 2 - width / 2) * share,
      y: kind === "card" ? near + way * (slack(a, height) + (bottom ? height - down : down) * share) : near + (way * Math.min(box.h, pill)) / 2 + down - height / 2,
      width: at.width * share,
    };
  };
  /** What's in two faces alike goes from its place in the one to its place in the other, as far as the shape has got. */
  const carry = (shapes: Shapes, opens: { x: number; y: number }) => {
    if (!pieces.length) return;
    if (!held && all.every((each) => each.velocity === 0 && each.value === each.target)) return drop();
    const wide = shapes.drop.w;
    const parted = ramp(gap.value, -wide, APART);
    for (const piece of pieces) {
      const [one, other] = [whereIs(piece.from, shapes), whereIs(piece.to, shapes)];
      const [across, down] = piece.to.face.kind === "card" ? [early(opens.x), opens.y] : [parted, parted];
      const mix = (from: number, to: number, share: number, off = 0) => from + (to - from) * share + off * loose.value;
      const now = (piece.now = { x: mix(one.x, other.x, across, piece.off?.x), y: mix(one.y, other.y, down, piece.off?.y), width: mix(one.width, other.width, across, piece.off?.width) });
      piece.copy.style.transform = `translate(${(now.x - piece.wide / 2).toFixed(2)}px, ${(now.y - piece.tall / 2).toFixed(2)}px) scale(${(now.width / piece.wide).toFixed(4)})`;
      // A figure goes on counting on the way.
      const text = piece.made.textContent ?? "";
      if (text !== piece.text) {
        piece.text = text;
        piece.copy.replaceChildren(...piece.made.cloneNode(true).childNodes);
      }
    }
  };
  const put = (piece: Piece) => {
    piece.copy.remove();
    piece.was.style.visibility = piece.is.style.visibility = "";
  };
  const drop = () => {
    pieces.forEach(put);
    pieces = [];
  };
  const order: Kind[] = ["pill", "drop", "card"];
  /** Whatever's in both of two faces of an activity sets off from the one that was showing. It's the same way in both directions, so to turn round half-way is nothing new. */
  const pickUp = (of: string, ...kinds: [Kind, Kind]) => {
    if (still() || !seen) return;
    const [one, other] = kinds.sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((kind) => faces.find((face) => face.of === of && face.kind === kind && !face.element.dataset.gone));
    if (!one || !other) return;
    let [shapes, opens] = [null as Shapes | null, null as { x: number; y: number } | null];
    for (const is of other.element.querySelectorAll<HTMLElement>("[data-piece]")) {
      const name = is.dataset.piece!;
      const flying = pieces.find((piece) => piece.of === of && piece.name === name);
      if (flying?.is === is && flying.from.face.kind === one.kind) continue;
      const was = [...one.element.querySelectorAll<HTMLElement>("[data-piece]")].find((each) => each.dataset.piece === name);
      if (!was) continue;
      const [from, to] = [placeIn(was, one.element), placeIn(is, other.element)];
      if (!from.width || !to.width) continue;
      if (flying) put(flying);
      // It's the larger of the two that's seen, drawn smaller.
      const [made, size] = to.width >= from.width ? [is, to] : [was, from];
      const copy = made.cloneNode(true) as HTMLElement;
      copy.removeAttribute("data-piece");
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      Object.assign(copy.style, { position: "absolute", top: "0", left: "0", width: `${size.width}px`, height: `${size.height}px`, margin: "0", zIndex: "1", visibility: "visible" });
      body.append(copy);
      was.style.visibility = is.style.visibility = "hidden";
      const piece: Piece = { of, name, was, is, made, copy, text: made.textContent ?? "", wide: size.width, tall: size.height, from: { face: one, at: from }, to: { face: other, at: to }, off: null, now: { x: 0, y: 0, width: 0 } };
      pieces = [...pieces.filter((each) => each !== flying), piece];
      if (!flying) continue;
      // Caught on its way somewhere else, it goes on from where it is.
      shapes ??= shapesNow();
      opens ??= opened(shapes.a);
      loose.jump(0);
      carry(shapes, opens);
      piece.off = { x: flying.now.x - piece.now.x, y: flying.now.y - piece.now.y, width: flying.now.width - piece.now.width };
      loose.jump(1);
      loose.to(0, { response: 0.3 });
    }
  };

  /** Runs after the springs on every frame, since it's asked for after them. */
  const run = () => {
    cancelAnimationFrame(frame);
    const loop = () => {
      const moving = all.some((each) => each.value !== each.target || each.velocity !== 0);
      frame = moving && !held ? requestAnimationFrame(loop) : 0;
      if (!moving && !wanted.open) stands = Infinity;
      draw();
    };
    if (still()) {
      all.forEach((each) => each.jump(each.target));
      return draw();
    }
    frame = requestAnimationFrame(loop);
  };

  const go = (each: typeof width, to: number, how: Spring) => (still() || !seen ? each.jump(to) : each.to(to, how));
  /** The second comes away from the first, once the first is small enough to be a pill. */
  const part = () => {
    stands = Infinity;
    if (gap.value < 0) joined = true;
    neck.jump(NECK);
    // The neck runs dry as it's drawn out, so it always breaks.
    go(neck, DRY, { response: 0.95 });
    go(gap, APART, { damping: 0.58, response: 0.46, velocity: 240 });
  };

  /** Sends every number to where it belongs, from wherever it is. */
  const settle = (velocity?: number) => {
    const { second, open } = wanted;
    const size = open ? large : small;
    const damping = (open ? 0.76 : 0.82) - 0.12 * lively;
    const extra = open ? 0 : swell;
    go(width, Math.min(room - EDGE * 2, size.width + extra), { damping, response: open ? 0.4 : 0.36 });
    go(height, size.height + extra / 3, { damping, response: open ? 0.46 : 0.38, velocity });
    const out = second !== null && !open;
    const wide = Math.max(pill, dropWidth.target);
    const shapes = shapesNow();
    if (open && shapes.b && stands === Infinity) stands = shapes.b.x;
    go(aside, out ? -(APART + wide) / 2 : 0, { damping, response: 0.42 });
    if (!out) go(gap, -wide, { damping: 1, response: 0.3 });
    else if (still() || !seen) part();
    else if (joined && gap.target > 0) go(neck, DRY, { response: 0.95 });
    run();
  };

  /** Measures what's on, and gives back what sets off for it. */
  const fit = (next: Wanted = wanted) => {
    const before = wanted;
    const look = getComputedStyle(stage);
    const read = (name: string) => Number.parseFloat(look.getPropertyValue(name)) || 0;
    mirrored = look.direction === "rtl";
    lively = read("--bisel-lively");
    edge = read("--bisel-edge-width") || 1;
    lean = -read("--bisel-sun");
    const control = look.getPropertyValue("--bisel-radius-control").trim();
    const corner = (Number.parseFloat(control) || 0) * (control.endsWith("rem") ? 16 : 1);
    round = Math.min(34, corner && corner + 8);
    room = stage.clientWidth;
    const shown = [...body.querySelectorAll<HTMLElement>("[data-face]")].filter((element) => [next.lead, next.second, before.lead, before.second].includes(element.dataset.of ?? "") || element.dataset.gone);
    faces = shown.map((element) => ({ element, of: element.dataset.of ?? "", kind: element.dataset.face as Kind, width: element.offsetWidth, height: element.offsetHeight }));
    const find = (kind: Kind, of: string | null) => faces.find((face) => face.kind === kind && face.of === of && !face.element.dataset.gone);
    const [here, card, other] = [find("pill", next.lead), find("card", next.lead), find("drop", next.second)];
    pill = read("--island-pill") || here?.height || pill;
    small = here ? { width: Math.max(here.width, pill), height: pill } : { width: pill, height: pill };
    if (card) large = { width: card.width, height: card.height };
    return () => {
      const changed = [before.lead, before.second].flatMap((id) => {
        const [was, is] = id === null ? [null, null] : [kindOf(id, before), kindOf(id, next)];
        return was && is && was !== is ? [[id!, was, is] as const] : [];
      });
      wanted = next;
      const grown = EDGE * 2 + Math.max(next.open || held ? large.height : small.height, height.value) + 72;
      if (Math.abs(grown - tall) > 1) stage.style.height = `${(tall = grown)}px`;
      if (other) {
        if (gap.value <= 0.5 - dropWidth.value || !seen) {
          dropWidth.jump(other.width);
          gap.jump(-Math.max(pill, other.width));
        } else dropWidth.to(other.width, { damping: 0.8 });
      }
      // It comes out of the edge of the screen as a drop, and is stretched from there.
      if (!before.lead && next.lead && seen) [width, height].forEach((each) => each.jump(pill));
      for (const [each, id, last] of [[arrived, next.lead, before.lead], [turned, next.second, before.second]] as const) {
        if (id === last) continue;
        each.jump(0);
        go(each, 1, { response: 0.36 });
      }
      // What isn't showing any more goes by itself from here, as the styles say.
      const showing = new Set([here, card, other].flatMap((face) => face?.element ?? []));
      for (const element of drawn) if (!showing.has(element)) Object.assign(element.style, { opacity: "", visibility: "", filter: "", scale: "" });
      drawn = showing;
      // What it was part of has gone from sight, and it goes with that.
      pieces.filter(({ of }) => !kindOf(of, next)).forEach(put);
      pieces = pieces.filter(({ of }) => kindOf(of, next));
      for (const [id, was, is] of changed) pickUp(id, was, is);
      if (held) return draw();
      settle();
      // A picture of it before the first frame, so nothing new is seen whole for a moment.
      draw();
      seen ||= next.lead !== null;
    };
  };

  return {
    fit,
    get sizes() { return { small, large }; },
    get height() { return height.value; },
    /** Under a hand it's as tall as the hand has pulled it, and as wide as goes with that. */
    hold(tallness: number, across: number) {
      if (!held) stands = shapesNow().b?.x ?? Infinity;
      held = true;
      stage.toggleAttribute("data-held", true);
      if (wanted.lead) pickUp(wanted.lead, "pill", "card");
      const reach = large.height - small.height || 1;
      const share = (tallness - small.height) / reach;
      const over = Math.max(0, tallness - Math.max(large.height, small.height));
      const h = share < 0 ? small.height + rubberband(tallness - small.height, 60) : over ? Math.max(large.height, small.height) + rubberband(over, 160) : tallness;
      const eased = early(between(share, 0, 1));
      const pulled = rubberband(across, 90);
      width.jump(small.width + (large.width - small.width) * eased + Math.abs(pulled) * 0.4 * (1 - eased) - (h > large.height ? (h - large.height) * 0.35 : 0));
      height.jump(h);
      aside.jump((mirrored ? -1 : 1) * pulled * 0.5 + (wanted.second && !wanted.open ? -(APART + Math.max(pill, dropWidth.target)) / 2 : 0));
      draw();
    },
    letGo(velocity: number) {
      held = false;
      stage.toggleAttribute("data-held", false);
      settle(velocity);
    },
    /** The drop pulled to one side: towards the pill it runs together with it again. */
    tug(across: number) {
      tugged = true;
      gap.jump(APART + rubberband((mirrored ? -1 : 1) * across, 40));
      run();
    },
    unhand() {
      tugged = false;
      if (joined) part();
      else go(gap, APART, { damping: 0.5, response: 0.34 });
      run();
    },
    swell(much: number) {
      if (swell === much) return;
      swell = much;
      if (!held && seen) settle();
    },
    focus(kind: Kind | null) {
      focused = kind;
      draw();
    },
    /** Something that has ended fades where it was, as a picture of itself. */
    fade(element: HTMLElement) {
      pieces.filter(({ of }) => of === element.dataset.of).forEach(put);
      pieces = pieces.filter(({ of }) => of !== element.dataset.of);
      const copy = element.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
      Object.assign(copy, { inert: true, id: "" }).setAttribute("aria-hidden", "true");
      copy.dataset.gone = "true";
      body.append(copy);
      copy.getBoundingClientRect();
      delete copy.dataset.on;
      delete copy.dataset.here;
      Object.assign(copy.style, { opacity: "", visibility: "", filter: "", scale: "" });
      setTimeout(() => copy.remove(), 320);
    },
    stop() {
      cancelAnimationFrame(frame);
      all.forEach((each) => each.stop());
      drop();
    },
  };
}

type Inside = Wanted & {
  primed: string | null;
  /** Said with the drop's name: how many more are behind it. */
  behind: string;
  start: (going: Going) => void;
  end: (id: string, faces: Iterable<HTMLElement>) => void;
  change: (id: string | null) => void;
  press: (event: PointerEvent<HTMLElement>, id: string) => void;
};
const Inside = createContext<Inside | null>(null);

export type IslandProps = Omit<ComponentProps<"div">, "children"> & {
  /** What it's called, for screen readers. */
  label: string;
  /** Which edge of the screen it hangs from. */
  at?: "top" | "bottom";
  /** What it's made of: dark in either appearance, or glass over what's behind it. */
  variant?: "ink" | "glass";
  /** What it shows while nothing is going on. Left out, it goes back over the edge until something is. */
  rest?: ReactNode;
  /** The id of the activity whose card is open, when the page decides. Left out, whoever presses it does. */
  open?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** The second activity has just come away from the first: a moment for a small sound. */
  onSplit?: () => void;
  /** At the edge of the nearest positioned element, not of the window. */
  contained?: boolean;
  /** An IslandActivity for each thing going on, wherever in here it is. */
  children?: ReactNode;
};

/**
 * What the app is doing now, as one small shape at the edge of the screen: a
 * pill that says it, and pressed or pulled, a card that does something about
 * it. It's never one box and then another. Its outline, its corners and what's
 * in it change together, and can be caught at any moment. Of several things the
 * most important has the pill, and the next comes away from it as a drop. The
 * others wait behind the drop: once a card has been seen, or the drop is swiped
 * to one side, it's the next one's turn.
 */
export function Island({ label, at = "top", variant = "ink", rest, open: given, onOpenChange, onSplit, contained = false, className, children, ...props }: IslandProps) {
  const t = useWords(islandWords);
  const [stage, body, rim, edges, ring, more, under, space] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)];
  const shape = useRef<ReturnType<typeof makeShape> | null>(null);
  const own = useId();
  const bottom = at === "bottom";
  const [going, setGoing] = useState<Going[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  /** Under a hand: whether it has been pulled far enough to show the card. */
  const [pulled, setPulled] = useState<{ id: string | null } | null>(null);
  const [primed, setPrimed] = useState<string | null>(null);
  /** Whose turn it has been. The lower, the sooner it has the drop. */
  const [turns, setTurns] = useState<Record<string, number>>({});
  const release = useRelease();

  const order = [...going].sort((a, b) => b.priority - a.priority || b.since - a.since);
  const asked = pulled ? pulled.id : given === undefined ? chosen : given;
  const opened = order.find(({ id, card }) => card && id === asked);
  const first = opened ?? order[0];
  const lead = first?.id ?? null;
  const open = Boolean(opened);
  const others = order.filter(({ id }) => id !== lead && id !== own).sort((a, b) => (turns[a.id] ?? 0) - (turns[b.id] ?? 0));
  const second = others[0]?.id ?? null;
  const waiting = others.length;
  useBottomBar(space, "--bisel-bar-space", bottom && !contained && lead !== null);

  /** The one in the drop goes to the end of the line, or the last of the line comes round to it. */
  const turn = (way: 1 | -1, id = way > 0 ? second : (others.at(-1)?.id ?? null)) => {
    if (id === null) return;
    setTurns((all) => ({ ...all, [id]: way > 0 ? Math.max(0, ...Object.values(all)) + 1 : Math.min(0, ...Object.values(all)) - 1 }));
  };
  const change = (id: string | null) => {
    setChosen(id);
    if (id === (opened?.id ?? null)) return;
    // Its card has been seen, so what waited behind it is next.
    if (opened && opened.id !== order[0].id) turn(1, opened.id);
    onOpenChange?.(id);
  };
  const steady = useSteady({
    change,
    split: () => onSplit?.(),
    start: (next: Going) => {
      const known = going.some(({ id }) => id === next.id);
      setGoing((all) => (known || all.some(({ id }) => id === next.id) ? all.map((each) => (each.id === next.id ? { ...next, since: each.since } : each)) : [...all, next]));
      if (!known && next.urgent && next.card && !(opened && opened.priority > next.priority)) change(next.id);
    },
    end: (id: string, faces: Iterable<HTMLElement>) => {
      for (const face of faces) if (face.dataset.on) shape.current?.fade(face);
      setGoing((all) => all.filter((each) => each.id !== id));
      setTurns(({ [id]: _, ...all }) => all);
      if (chosen === id) change(null);
    },
    /** Pressed and let go, it opens. Pulled, it comes out as far as the hand goes, and back. The drop, pulled to one side, makes way for the next. */
    press: (event: PointerEvent<HTMLElement>, id: string) => {
      const now = shape.current;
      if (event.button !== 0 || !event.isPrimary || !now) return;
      const [wasOpen, dropped] = [open, event.currentTarget.dataset.face === "drop"];
      let from = { x: event.clientX, y: event.clientY, height: now.height };
      const speed = velocityTracker();
      let way: "pull" | "turn" | null = null;
      let shows = wasOpen;
      setPrimed(id);
      if (!wasOpen) now.swell(-5);
      release.current?.();
      const end = (up: globalThis.PointerEvent) => {
        release.current?.();
        release.current = null;
        now.swell(0);
        if (!way) return;
        // Held still before it let go, it isn't thrown.
        const [x, y] = [up.clientX - from.x, (up.clientY - from.y) * (bottom ? -1 : 1)];
        speed.add(up.timeStamp, way === "turn" ? x : y);
        const velocity = up.type === "pointerup" ? speed.velocity() : 0;
        swallowClick(80);
        if (way === "turn") {
          now.unhand();
          if (up.type === "pointerup" && Math.abs(x + project(velocity) * 0.2) > 26) turn(1);
          return;
        }
        const { small, large } = now.sizes;
        const opens = up.type === "pointerup" ? now.height + project(velocity) * 0.4 > (small.height + large.height) / 2 : wasOpen;
        setPulled(null);
        change(opens ? id : null);
        // The page may decide otherwise, and what it settles to is what it's told next.
        now.letGo(velocity);
      };
      release.current = followPress(event, (move) => {
        const [x, y] = [move.clientX - from.x, (move.clientY - from.y) * (bottom ? -1 : 1)];
        speed.add(move.timeStamp, way === "turn" ? x : y);
        if (!way) {
          if (Math.hypot(x, y) < 4) return;
          way = dropped && waiting > 1 && Math.abs(x) > Math.abs(y) ? "turn" : "pull";
          speed.reset();
          now.swell(0);
          // What's pulled out of the drop is its own card, from the first pixel.
          if (dropped && way === "pull") setPulled({ id });
        }
        if (way === "turn") return now.tug(x);
        now.hold(from.height + y, wasOpen ? x * 0.3 : x);
        const { small, large } = now.sizes;
        const next = (now.height - small.height) / (large.height - small.height || 1) > (dropped ? -0.2 : shows ? 0.45 : 0.3);
        if (next !== shows || !pulled) setPulled({ id: (shows = next) ? id : null });
      }, end);
    },
  });

  useIsomorphicLayoutEffect(() => {
    const all = (name: string) => [...stage.current!.querySelectorAll<HTMLElement>(`.bisel-island-${name}`)];
    const made = makeShape({ stage: stage.current!, body: body.current!, rim: rim.current!, edges: edges.current, ring: ring.current!, more: more.current!, under: under.current!, shades: all("shade"), casts: all("cast"), panes: all("pane") }, { bottom, contained, onSplit: steady.split });
    shape.current = made;
    return () => {
      made.stop();
      shape.current = null;
    };
  }, [bottom, variant, contained]);
  useIsomorphicLayoutEffect(() => {
    const now = shape.current;
    if (!now) return;
    stage.current!.toggleAttribute("data-instant", still());
    now.fit({ lead, second, open, waiting })();
    // Not the stage itself: how tall that is, it says.
    return onSize([stage.current!.parentElement!, ...body.current!.querySelectorAll("[data-face]")], () => now.fit());
  }, [lead, second, open, waiting, primed, going, bottom, variant, contained]);

  // Escape and a press anywhere else put the card away.
  useEffect(() => {
    if (!open) return;
    const outside = (event: globalThis.PointerEvent) => !stage.current?.contains(event.target as Node) && steady.change(null);
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      steady.change(null);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [open, steady]);

  // What had the focus often goes as it's pressed. The focus stays in the island.
  const focused = useRef<string | null>(null);
  useIsomorphicLayoutEffect(() => {
    if (!focused.current || pulled) return;
    const at = document.activeElement;
    if (at && at !== document.body && body.current?.contains(at) && !at.closest("[inert]")) return;
    const on = (kind: Kind) => body.current?.querySelector<HTMLElement>(`[data-face=${kind}][data-on]`);
    const face = open ? on("card") : ((focused.current === "drop" && on("drop")) || on("pill"));
    const next = open && keyboardInitiated() ? (face?.querySelector<HTMLElement>(FOCUSABLE) ?? face) : face;
    keyboardInitiated() ? next?.focus({ preventScroll: true }) : focusByHand(next);
  }, [lead, second, open]);
  /** The pill comes first and then the drop, wherever in the page their activities stand. And with the drop, the arrows bring round the next. */
  const pressKey = (event: KeyboardEvent) => {
    const [pill, drop] = ["pill", "drop"].map((kind) => body.current!.querySelector<HTMLElement>(`[data-face=${kind}][data-on]`));
    const at = event.target;
    if (at === drop && waiting > 1 && /^Arrow/.test(event.key)) {
      event.preventDefault();
      return turn(event.key === "ArrowUp" || event.key === (getComputedStyle(drop!).direction === "rtl" ? "ArrowRight" : "ArrowLeft") ? -1 : 1);
    }
    if (event.key !== "Tab" || !pill || !drop || (at !== pill && at !== drop)) return;
    if (at === (event.shiftKey ? drop : pill)) {
      event.preventDefault();
      return (event.shiftKey ? pill : drop).focus();
    }
    // On its way out it leaves from whichever comes last on that side, and the browser does the rest.
    const later = pill.compareDocumentPosition(drop) & Node.DOCUMENT_POSITION_FOLLOWING ? drop : pill;
    (event.shiftKey ? (later === drop ? pill : drop) : later).focus({ preventScroll: true });
  };

  const [said, setSaid] = useState("");
  const last = useRef<string | null>(null);
  /** What was going on when the page came isn't news. */
  const begun = useRef(false);
  const news = lead === own ? "" : (first?.label ?? "");
  useEffect(() => {
    if (begun.current && last.current !== lead) setSaid(news);
    last.current = lead;
  }, [lead, news]);
  useEffect(() => {
    const timer = setTimeout(() => (begun.current = true));
    return () => clearTimeout(timer);
  }, []);

  const behind = waiting > 1 ? `, ${t.moreItems(waiting - 1)}` : "";
  const value = useMemo<Inside>(() => ({ lead, second, open, waiting, primed, behind, start: steady.start, end: steady.end, change: steady.change, press: steady.press }), [lead, second, open, waiting, primed, behind, steady]);
  const faceOf = (target: EventTarget) => (target as Element).closest<HTMLElement>("[data-face]")?.dataset.face as Kind | undefined;
  return (
    <Inside value={value}>
      <div role="region" aria-label={label} aria-owns={open || !second || !first ? undefined : `${first.dom}-pill ${others[0].dom}-drop`} className={cn("bisel-island pointer-events-none", contained ? "absolute" : "fixed", "inset-x-2 z-20 flex justify-center", bottom ? "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--bisel-nav-space,0px))]" : "top-[max(0.5rem,env(safe-area-inset-top))]", className)} {...props}>
        <div
          ref={stage}
          data-bottom={bottom || undefined}
          data-gone={lead === null || undefined}
          data-open={open || undefined}
          data-variant={variant}
          className="bisel-island-stage text-body"
          style={{ "--tone": first?.tone && lampColor(first.tone) } as React.CSSProperties}
          onKeyDown={pressKey}
          onFocus={(event) => {
            const face = faceOf(event.target);
            focused.current = face ?? "pill";
            shape.current?.focus(face && event.target.matches("[data-face]:focus-visible") ? face : null);
          }}
          onBlur={(event) => {
            if (event.target.isConnected && !event.target.closest("[inert]")) focused.current = null;
            shape.current?.focus(null);
          }}
        >
          <span ref={under} aria-hidden className="bisel-island-under">
            {[0, 1].map((index) => <span key={index} className="bisel-island-throw"><i className="bisel-island-cast" /></span>)}
            {[0, 1].map((index) => <i key={index} className="bisel-island-shade" />)}
          </span>
          <span ref={more} aria-hidden data-appearance={variant === "ink" ? "dark" : undefined} className="bisel-island-more" />
          {variant === "glass" && [0, 1].map((index) => <span key={index} aria-hidden className="bisel-island-pane" />)}
          <span ref={rim} aria-hidden data-appearance={variant === "ink" ? "dark" : undefined} data-variant={variant} className="bisel-island-rim" />
          <div
            ref={body}
            data-appearance={variant === "ink" ? "dark" : undefined}
            data-variant={variant}
            className="bisel-island-body pointer-events-auto text-ink"
            onPointerEnter={(event) => event.pointerType === "mouse" && !open && first?.card && shape.current?.swell(6)}
            onPointerLeave={() => shape.current?.swell(0)}
          >
            {rest !== undefined && rest !== null && <IslandActivity id={own} label={label} priority={-Infinity} compact={rest} />}
            {children}
          </div>
          {variant === "glass" && <span ref={edges} aria-hidden className="bisel-island-edge" />}
          <span ref={ring} aria-hidden hidden className="bisel-island-ring" />
        </div>
        <span ref={space} aria-hidden className="invisible h-control-md w-px" />
        <span role="status" className="sr-only">{said}</span>
      </div>
    </Inside>
  );
}

export type IslandActivityProps = {
  /** What tells it from the others, for as long as it goes on. */
  id: string;
  /** What's going on, in a few words: "Call from Pilar Soto". Read out once, when it gets the pill. */
  label: string;
  /** The highest has the pill. Between equals, the latest. */
  priority?: number;
  /** At the start of the pill, and alone in the drop. */
  icon?: ReactNode;
  /** The rest of the pill: a few words, a figure. */
  compact?: ReactNode;
  /** What the drop shows, when that isn't the icon. */
  drop?: ReactNode;
  /** The card it opens into. Given a function, it's called with what closes it. Without a card the pill only says what it says. */
  expanded?: ReactNode | ((close: () => void) => ReactNode);
  /** How wide the card is, in pixels, where there's room. */
  width?: number;
  /** The card comes up to its own edge, without the usual margin: for a picture or a map. */
  flush?: boolean;
  /** Opens by itself as it starts. For what has to be answered, like a call. */
  urgent?: boolean;
  /** The light it gives when the theme's things glow. */
  tone?: LightTone;
};

/**
 * One thing that's going on. It's there for as long as it's on the page:
 * render it when it starts, stop when it ends, from any component inside the
 * Island.
 */
export function IslandActivity({ id, label, priority = 0, icon, compact, drop, expanded, width = 360, flush = false, urgent = false, tone }: IslandActivityProps) {
  const island = useContext(Inside);
  if (!island) throw new Error("An IslandActivity goes inside an Island.");
  const { lead, second, open, primed, behind, start, end, change, press } = island;
  const dom = useId();
  const [pill, small, card] = [useRef<HTMLButtonElement & HTMLDivElement>(null), useRef<HTMLButtonElement & HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const opens = expanded !== undefined && expanded !== null;
  useIsomorphicLayoutEffect(() => {
    start({ id, dom, label, priority, urgent, tone, card: opens, since: performance.now() });
  }, [id, dom, label, priority, urgent, tone, opens, start]);
  useIsomorphicLayoutEffect(() => {
    // The pictures it leaves are taken from what's there as it goes.
    const faces = [pill, small, card];
    return () => end(id, faces.flatMap(({ current }) => current ?? []));
  }, [id, end]);
  const [isLead, isSecond] = [lead === id, second === id && !open];
  const isOpen = isLead && open;
  const drawn = useDrawn(isOpen || primed === id);
  const Tag = opens ? "button" : "div";
  const shared = (face: "pill" | "drop", here: boolean, on: boolean) => ({
    id: `${dom}-${face}`,
    "data-face": face,
    "data-of": id,
    "data-here": here || undefined,
    "data-on": on || undefined,
    inert: !on,
    ...(opens && { type: "button" as const, "aria-expanded": isOpen, onPointerDown: (event: PointerEvent<HTMLElement>) => press(event, id), onClick: () => change(id) }),
  });
  // Nothing in them is pressed by itself: a figure that changes under the hand would take the press along with it, and in Safari there'd be no click.
  return (
    <>
      <Tag ref={pill} {...shared("pill", isLead, isLead && !open)} className={cn("bisel-island-face h-(--island-pill) max-w-full px-3.5 font-medium whitespace-nowrap", opens && "bisel-island-press")}>
        <span className="pointer-events-none flex h-full items-center gap-2">
          <span className="sr-only">{label}</span>
          {icon && <span className="-ms-1 grid shrink-0 place-items-center [&>svg]:size-4">{icon}</span>}
          {compact}
        </span>
      </Tag>
      <Tag ref={small} {...shared("drop", isSecond, isSecond)} className={cn("bisel-island-face h-(--island-pill) min-w-(--island-pill)", opens && "bisel-island-press")}>
        <span className="pointer-events-none grid h-full place-items-center [&>svg]:size-4">
          <span className="sr-only">{label}{isSecond && behind}</span>
          {drop ?? icon}
        </span>
      </Tag>
      {opens && drawn && (
        <div ref={card} role="group" aria-label={label} tabIndex={-1} data-face="card" data-of={id} data-here={isLead || undefined} data-on={isOpen || undefined} inert={!isOpen} onPointerDown={(event) => !(event.target as Element).closest(PRESSABLE) && press(event, id)} className={cn("bisel-island-face bisel-island-card outline-none", !flush && "p-4")} style={{ width: `min(${width}px, 100% - 1rem)` }}>
          {typeof expanded === "function" ? expanded(() => change(null)) : expanded}
        </div>
      )}
    </>
  );
}

export type IslandPieceProps = ComponentProps<"span"> & {
  /** The same in the pill, the drop and the card. */
  name: string;
};

/**
 * Something that's in more than one face of an activity: a cover, a face, a
 * figure. With the same name round each, it isn't faded from one to the other.
 * It travels, from the pill to the card or out into the drop, and grows on the
 * way.
 */
export function IslandPiece({ name, className, ...props }: IslandPieceProps) {
  return <span data-piece={name} className={cn("block shrink-0", className)} {...props} />;
}
