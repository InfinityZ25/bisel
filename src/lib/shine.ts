import { everyFrame, layAbove } from "./above.js";
import { feelOf, getFeel, onFeel } from "./feel.js";
import { bookLight, mayLight } from "./flash.js";
import { prefersReducedMotion } from "./spring.js";
import { blend, css, isDark, safeRed, toneRgb, type LightTone, type Rgb } from "./tone.js";

export type ShineOptions = {
  tone?: LightTone;
  /** From 0 to 1. */
  strength?: number;
  /** Milliseconds until it has gone. */
  duration?: number;
};

/** Comes up at once and dies away like a filament: quickly at first, and then for a long time hardly. It holds before it begins as well: that can be a frame later, and a frame without it is a blink. */
const pulse = (light: HTMLElement, from: number, to: number, duration: number, easing = "cubic-bezier(0.2, 0.6, 0.3, 1)") =>
  light.animate(
    [
      { opacity: from, easing },
      { opacity: to, offset: Math.min(0.3, 110 / duration), easing: "cubic-bezier(0.25, 0.3, 0.45, 1)" },
      { opacity: to * 0.4, offset: 0.45, easing: "cubic-bezier(0.35, 0, 0.6, 1)" },
      { opacity: 0 },
    ],
    { duration, fill: "both" },
  );

const made = (style: string) => {
  const light = document.createElement("div");
  light.style.cssText = `position:absolute;inset:0;opacity:0;will-change:opacity;${style}`;
  return light;
};

/** Something that's lit for a moment. */
type Passing = { light: HTMLElement; away: () => void; look: string; /** It took over from another without getting any brighter, and may do that once. */ wentOver: boolean; going?: Animation };
/** By what's lit: an element, or the screen. */
const passing = new Map<Element | null, Passing>();
/** The breath of those that stay. It's held for the moment, or it would be one change more. */
const breaths = new Set<Animation>();
const shining = (light: HTMLElement) => Number(getComputedStyle(light).opacity);

/** Puts a light out, from however bright it is. */
function out({ light, away }: Pick<Passing, "light" | "away">, duration: number, opacity = [shining(light), 0], easing = "ease-out") {
  if (!light.isConnected) return;
  light.getAnimations().forEach((animation) => animation.cancel());
  void light.animate({ opacity }, { duration, easing, fill: "both" }).finished.then(away, away);
}

/** What the old one has to give at each step for the two together to stay as bright as it was, while the new one comes up in a straight line. Two simple fades would dip halfway, and a dip is a flash. */
const givingWay = (left: number) => Array.from({ length: 9 }, (_, step) => (step < 8 ? Math.max(0, 1 - (1 - left) / (1 - (left * step) / 8)) : 0));

/**
 * Lights something up for a moment. If that would be a flash it doesn't get any
 * brighter: what's still there of the light before stays a little longer, or
 * goes over, once, into what was asked for. Gives back what puts it out sooner.
 */
function pass(what: Element | null, look: string, box: Pick<DOMRect, "left" | "top" | "right" | "bottom">, most: number, duration: number, make: () => Pick<Passing, "light" | "away">): () => void {
  const before = passing.get(what);
  const left = before ? shining(before.light) : 0;
  const rises = mayLight(box);
  if (!rises && (left < 0.03 || (before!.wentOver && before!.look !== look))) return () => {};
  let mine = before!;
  if (before?.look !== look) {
    passing.set(what, (mine = { ...make(), look, wentOver: !rises }));
    if (before && rises) out(before, Math.min(110, duration * 0.3));
    else if (before) out(before, Math.min(110, duration * 0.3), givingWay(left), "linear");
  } else if (rises) mine.wentOver = false;
  if (!what) breaths.forEach((breath) => breath.pause());
  const going = pulse(mine.light, mine === before ? left : 0, rises ? most : left, duration, rises ? undefined : "linear");
  mine.going?.cancel();
  mine.going = going;
  const end = (sooner: boolean) => {
    if (mine.going !== going) return;
    if (passing.get(what) === mine) passing.delete(what);
    if (!what) breaths.forEach((breath) => breath.play());
    if (sooner) out(mine, 260);
    else mine.away();
  };
  void going.finished.then(() => end(false), () => {});
  return () => end(true);
}

/** What light does with distance, as blurs one over another: a bright line, and then less and less for a long way. */
const falls: [blur: number, spread: number, alpha: number][] = [[2, 0.5, 0.95], [9, 0, 0.6], [28, 2, 0.4], [80, 8, 0.3], [170, 20, 0.16]];

/** Whether there's anything in a list of colours that can be seen. */
const shows = (colours: string) => (colours.match(/\w+\([^()]*\)/g) ?? []).some((colour) => !/^rgba\(.*, 0\)$|\/ 0\)$/.test(colour));
/**
 * What of it light falls on. Something with a face has an edge, and that
 * catches it. A drawing has an outline of its own. A wrapper has neither, but
 * what it holds may. And words are only words: the light is behind them.
 */
function seenOf(element: Element): [seen: Element, how: "edge" | "outline" | "none"] {
  for (let seen = element; ; seen = seen.firstElementChild!) {
    const { backgroundColor, backgroundImage, borderTopWidth, borderTopColor, boxShadow, borderRadius } = getComputedStyle(seen);
    if (backgroundImage !== "none" || shows(backgroundColor) || shows(boxShadow) || (parseFloat(borderTopWidth) && shows(borderTopColor))) return [seen, "edge"];
    if (seen instanceof SVGElement || seen instanceof HTMLImageElement) return [seen, parseFloat(borderRadius) ? "edge" : "outline"];
    if (seen.childElementCount !== 1 || [...seen.childNodes].some((node) => node.nodeType === 3 && node.nodeValue!.trim())) return [element, "none"];
  }
}

/** How light leaves the outline of a drawing: blurs again, but of its shape, so how far and how strong are figures of their own. */
const rims: [blur: number, alpha: number][] = [[1.2, 1.6], [5, 0.75], [15, 0.55], [34, 0.4]];
let halos = 0;
/** Light round a drawing, made from its own shape. The shape itself is left out, but softly: its rim catches some, and when it shakes the light comes a little after it and must not show where it was cut. */
function haloOf(drawing: Element, { width, height }: DOMRect, rgb: Rgb, reach: number) {
  const name = `bisel-halo-${halos++}`;
  const far = 120 * reach;
  const shape = drawing.cloneNode(true) as HTMLElement;
  shape.style.cssText += `;all:revert-layer;display:block;position:static;margin:0;width:${width}px;height:${height}px;max-width:none`;
  const holder = document.createElement("div");
  holder.innerHTML = `<svg width="0" height="0" style="position:absolute"><filter id="${name}" filterUnits="userSpaceOnUse" x="${-far}" y="${-far}" width="${width + far * 2}" height="${height + far * 2}" color-interpolation-filters="sRGB">${rims.map(([blur, alpha], at) => `<feGaussianBlur in="SourceAlpha" stdDeviation="${blur * reach}"/><feComponentTransfer result="b${at}"><feFuncA type="linear" slope="${alpha}"/></feComponentTransfer>`).join("")}<feMerge result="all">${rims.map((_, at) => `<feMergeNode in="b${at}"/>`).join("")}</feMerge><feFlood flood-color="${css(rgb)}"/><feComposite in2="all" operator="in" result="lit"/><feGaussianBlur in="SourceAlpha" stdDeviation="2.4"/><feComposite in="lit" operator="out"/></filter></svg>`;
  holder.style.filter = `url(#${name})`;
  holder.append(shape);
  return holder;
}

const none = () => {};
/** What's shaking it that's ours, in the order it was begun. */
const shaking = (element: Element) => element.getAnimations().filter(({ id, playState }) => /^bisel-(transform|translate|scale)$/.test(id) && playState === "running");
/** Whether it's shaken from where it was put. If something of its own turns or moves it as well, there's no telling the two apart. */
const fromRest = (all: Animation[]) => ["transform", "translate", "scale"].every((way) => (all.find(({ id }) => id === `bisel-${way}`)?.effect as KeyframeEffect | undefined)?.composite !== "add");

/**
 * Keeps a light round something that moves. Read where that is and gone after,
 * the light would come a frame late, and two on a phone, where what shakes is
 * moved by the graphics card: enough to see where it was. So it's put where the
 * thing will be once it's still, and shaken in the same way by the same clock.
 */
function follow(light: HTMLElement, held: HTMLElement, seen: Element, width: number, height: number): () => boolean {
  const copies = new Map<Animation, Animation>();
  let [was, at] = ["", ""];
  return () => {
    const box = seen.getBoundingClientRect();
    let { x, y } = box;
    if (was !== (was = `${x} ${y}`)) {
      let part: Element | null = seen;
      while (part && !shaking(part).length) part = part.parentElement;
      const all = part instanceof HTMLElement ? shaking(part) : [];
      const alike = all.length && fromRest(all) ? all : [];
      if (alike.length) {
        const { offsetWidth, offsetHeight } = part as HTMLElement;
        const { transform, translate, scale, transformOrigin } = getComputedStyle(part!);
        const [[across, down = 0], [wider, taller = wider], [left, top]] = [[translate, 0], [scale, 1], [transformOrigin, 0]].map(([list, not]) => (list === "none" ? [not as number] : String(list).split(" ").map(parseFloat)));
        const moved = new DOMMatrix().translate(across, down).scale(wider, taller).multiply(new DOMMatrix(transform));
        // The point it turns about: from the middle of its box as it is now, back by what's been done to that.
        const now = part!.getBoundingClientRect();
        const off = moved.transformPoint({ x: offsetWidth / 2 - left, y: offsetHeight / 2 - top });
        const [aboutX, aboutY] = [now.x + now.width / 2 - off.x, now.y + now.height / 2 - off.y];
        const middle = moved.inverse().transformPoint({ x: x + box.width / 2 - aboutX, y: y + box.height / 2 - aboutY });
        [x, y] = [aboutX + middle.x - width / 2, aboutY + middle.y - height / 2];
        held.style.transformOrigin = `${aboutX - x}px ${aboutY - y}px`;
      }
      for (const [each, copy] of copies) if (!alike.includes(each)) copies.delete(each) && copy.cancel();
      for (const each of alike) {
        if (copies.has(each)) continue;
        const effect = each.effect as KeyframeEffect;
        const copy = held.animate(effect.getKeyframes() as Keyframe[], { ...(effect.getTiming() as KeyframeAnimationOptions), composite: effect.composite });
        copies.set(each, copy);
        const together = () => void (copies.has(each) && (copy.startTime = each.startTime));
        if (each.startTime === null) each.ready.then(together, none);
        else together();
      }
      const place = `translate(${Math.round(x * 100) / 100}px, ${Math.round(y * 100) / 100}px)`;
      if (place !== at) light.style.transform = at = place;
    }
    return box.width > 0;
  };
}

/** Light comes up round something and dies away: it was saved, chosen, hit, healed. It falls on what's beside it, whatever would clip it. */
export function shine(element: HTMLElement | null | undefined, { tone = "accent", strength = 0.6, duration = 900 }: ShineOptions = {}) {
  const much = feelOf("glow") * Math.min(1, strength);
  if (!element || !much) return;
  const [seen, how] = seenOf(element);
  const box = seen.getBoundingClientRect();
  const { width, height, top, right, bottom, left } = box;
  if (!width || bottom < 0 || top > innerHeight) return;
  const near = how === "none" ? 0 : 8;
  pass(element, [tone, much, how, Math.round(width), Math.round(height)].join(), { left: left - near, top: top - near, right: right + near, bottom: bottom + near }, 0.4 + 0.6 * much, duration, () => {
    const own = toneRgb(tone, element);
    const rgb = width * height > innerWidth * innerHeight * 0.2 ? safeRed(own) : own;
    const dark = isDark(element);
    const reach = 0.45 + much * 0.75;
    const light = made(`inset:0 auto auto 0;width:${width}px;height:${height}px`);
    const held = document.createElement("div");
    held.style.cssText = "position:absolute;inset:0";
    light.append(held);
    if (how === "edge") {
      const outside = falls.map(([blur, spread, alpha]) => `0 0 ${blur * reach}px ${spread * reach}px ${css(rgb, alpha * (dark ? 1 : 0.9))}`);
      // Its own edge catches it first, and a little gets onto its face.
      const inside = [`inset 0 0 0 1px ${css(dark ? blend(rgb, [255, 255, 255], 0.55) : rgb, 0.9)}`, `inset 0 0 ${26 * reach}px ${css(rgb, dark ? 0.32 : 0.24)}`];
      held.style.borderRadius = getComputedStyle(seen).borderRadius;
      held.style.boxShadow = [...outside, ...inside].join();
    } else {
      const wide = document.createElement("div");
      wide.style.cssText = `position:absolute;inset:-60%;background:radial-gradient(closest-side, ${thinning(rgb, much * (how === "none" ? 0.5 : 0.3), 0.3)})`;
      held.append(wide);
      if (how === "outline") held.append(haloOf(seen, box, rgb, reach));
    }
    const away = layAbove(light);
    const there = follow(light, held, seen, width, height);
    const stay = () => {
      if (!there()) away();
      return light.isConnected;
    };
    stay();
    everyFrame(stay);
    return { light, away };
  });
}

export type ScreenGlowOptions = ShineOptions & {
  /** Where it comes from: all round the edge, one side of it, or the middle. */
  from?: "edges" | "top" | "bottom" | "start" | "end" | "middle";
  /** Stays until what this gives back is called. For a state, like an alarm or a night mode, and not for a moment. */
  hold?: boolean;
  /** While it's held, breathes this many times a minute. Never fast enough to be a flash: 20 is the most. Not for whoever asked for less motion. */
  breathe?: number;
};

/** What's left of a light on its way out, as the stops of a gradient: less by the square of how far. `near` is where it's down to half. */
const thinning = (rgb: Rgb, alpha: number, near: number, place = (far: number) => `${far * 100}%`) => {
  const left = (far: number) => 1 / (1 + (far / near) ** 2);
  return Array.from({ length: 13 }, (_, index) => {
    const far = (index / 12) ** 1.6;
    return `${css(rgb, (alpha * (left(far) - left(1))) / (1 - left(1)))} ${place(far)}`;
  }).join();
};

/**
 * The light itself: as if something bright stood just off that side of the
 * screen. Its middle is nearly white, as in anything that's hot. One that stays
 * keeps to the very edge, and past it is thin enough to go on reading under.
 */
function screenful(tone: LightTone, from: NonNullable<ScreenGlowOptions["from"]>, much: number, stays = false) {
  const dark = isDark();
  const rgb = safeRed(toneRgb(tone));
  const core = blend(rgb, [255, 255, 255], dark ? 0.62 : 0.3);
  const onSide = from !== "edges" && from !== "middle";
  const [wide, hot] = stays ? (onSide ? [(dark ? 0.18 : 0.12) * much, 0.85 * much] : [0.17 * much, 0.8 * much]) : dark ? [0.62 * much, 0.7 * much] : [0.6 * much, 0.55 * much];
  const layers: string[] = [];
  if (from === "edges")
    for (const way of ["bottom", "top", "left", "right"]) {
      layers.push(`linear-gradient(to ${way}, ${thinning(core, hot * 0.6, 0.12, (far) => (stays ? `${far * 2.5}rem` : `${far * 14}vmin`))})`);
      layers.push(`linear-gradient(to ${way}, ${thinning(rgb, wide * 0.8, 0.24, (far) => `${far * 42}vmin`)})`);
    }
  else if (from === "middle") layers.push(`radial-gradient(30vmax 30vmax, ${thinning(core, stays ? 0 : hot * 0.55, 0.16)})`, `radial-gradient(80vmax 80vmax, ${thinning(rgb, wide * 0.8, 0.24)})`);
  else {
    const across = from === "start" || from === "end";
    const side = across ? ((from === "end") !== (getComputedStyle(document.body).direction === "rtl") ? "right" : "left") : from;
    // One that stays stands right at the edge, or on a dark page there'd be hardly anything of it to see.
    const off = stays ? 0.4 : 3.5;
    // And on a phone what's written begins closer to it.
    const rim = "calc(2.2vmin + 1.7rem)";
    const at = { top: `50% ${-off}%`, bottom: `50% ${100 + off}%`, left: `${-off}% 50%`, right: `${100 + off}% 50%` }[side];
    layers.push(
      `radial-gradient(${across ? `${stays ? rim : "max(15vw, 7rem)"} ${stays ? 78 : 62}vh` : `${stays ? 78 : 62}vw ${stays ? rim : "max(17vh, 7rem)"}`} at ${at}, ${thinning(core, hot, stays ? 0.26 : 0.17)})`,
      `radial-gradient(${across ? "86vw 130vh" : "130vw 96vh"} at ${at}, ${thinning(rgb, wide, stays ? 0.36 : 0.24)})`,
    );
    // Paper can't get any whiter. What tells the eye that one side is lit is that the other is a little less so, and has a little of the opposite colour, as a shadow does.
    const shade = blend(toneRgb("var(--bisel-ink)"), rgb.map((value) => 255 - value) as Rgb, 0.4);
    if (!dark) layers.push(`linear-gradient(to ${{ top: "bottom", bottom: "top", left: "right", right: "left" }[side]}, transparent 18%, ${css(shade, (stays ? 0.05 : 0.09) * much)})`);
  }
  return made(`background:${layers.join()}`);
}

/** The screen itself lights up from its edges. Gives back what puts it out. */
export function glowScreen({ tone = "accent", strength = 0.6, duration = 900, from = "edges", hold = false, breathe = 0 }: ScreenGlowOptions = {}): () => void {
  const much = feelOf("glow") * Math.min(1, strength);
  if (!much) return () => {};
  if (hold) return stayLit(screenful(tone, from, much, true), breathe);
  return pass(null, [tone, from, much].join(), { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, 1, duration, () => {
    const light = screenful(tone, from, much);
    return { light, away: layAbove(light) };
  });
}

function stayLit(light: HTMLElement, breathe: number) {
  const away = layAbove(light);
  // Put on and off ten times a second, it still comes up once.
  const [delay, giveBack] = bookLight();
  light.animate({ opacity: [0, 1] }, { duration: 420, delay, easing: "ease-out", fill: "forwards" });
  let breath: Animation | undefined;
  // One at a time, or together they'd make a flash.
  if (breathe && !breaths.size && !prefersReducedMotion()) {
    breath = light.animate({ opacity: [1, 0.55] }, { duration: 30000 / Math.min(20, breathe), delay: delay + 420, easing: "ease-in-out", direction: "alternate", iterations: Infinity });
    breaths.add(breath);
  }
  // Whoever turns the light down while it's there sees it go down.
  const first = getFeel().glow;
  const unlisten = onFeel(() => (light.style.filter = `opacity(${getFeel().glow / first})`));
  return () => {
    unlisten();
    giveBack();
    if (breath) breaths.delete(breath);
    out({ light, away }, 320);
  };
}
