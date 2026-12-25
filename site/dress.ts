/*
 * Puts a theme on the page a part at a time. A knob set on <html> has the
 * browser work out every element there is again, and the front page has four
 * thousand of them for the hundred that are seen: a quarter of a second in
 * Safari, at every notch of a dial. So what's seen wears it at once, by itself.
 * The rest follows when the hand is still, some of it in each frame. The page
 * itself takes over what they all wear already, which is that quarter of a
 * second again, once nobody is doing anything.
 */

/** As many elements as are worked out well within a frame or two. A larger part is taken by its children. */
const MOST = 240;
/** The same for what follows, in frames that may have something else moving in them. */
const SOME = 90;
/** How long nothing has changed before the rest follows, in milliseconds. */
const STILL = 180;
/** How long since anybody did anything before the page takes over. */
const AWAY = 300;
/** What a face is made of that nothing inside it takes from it. */
const FACE = ["background-color", "background-image", "box-shadow", "border-color", "border-radius"];

type Part = HTMLElement | SVGElement;
const isPart = (node: Node): node is Part => (node instanceof HTMLElement || node instanceof SVGElement) && !node.matches("script, style, link");

let goal: [name: string, value: string][] = [];
/** What wears it by itself until the page does, and which one it has on. */
const wearing = new Map<Part, typeof goal>();
let timer: ReturnType<typeof setTimeout> | undefined;
let frame = 0;

/** Something that wears it and isn't seen, to ask what the page itself will look like. */
let swatch: HTMLElement | undefined;
/**
 * What holds the parts and has a face of its own, as a well does: if it wore the
 * theme, everything in it would have to. So a copy of it in the swatch does, and
 * it's told what that looks like.
 */
const faces = new Map<HTMLElement, { copy: HTMLElement; /** What it's told, and what of. */ told: Map<string, string> }>();
const lookOf = (element: Element, names: Iterable<string> = FACE) => {
  const drawn = getComputedStyle(element);
  return new Map([...names].map((name) => [name, drawn.getPropertyValue(name)]));
};

/** A component gives what's inside it colours it has worked out itself, and so does what's dark on a light page: it's worn as a whole, or not at all. */
const isWhole = (part: HTMLElement) => /(^|\s)bisel-(?!theme)/.test(part.className) || part.matches("pre, table, .prose, [data-appearance]");
const sizeOf = (part: Element) => part.getElementsByTagName("*").length;

const isSeen = (part: Element) => {
  const { top, bottom, left, right } = part.getBoundingClientRect();
  return bottom > 0 && top < innerHeight && right > 0 && left < innerWidth;
};
/** Everything in parts of so many elements at the most: those that are seen, those that aren't, and what's too large and holds them. */
function parts(most: number) {
  const [seen, unseen, holders]: [Part[], Part[], HTMLElement[]] = [[], [], [document.body]];
  const visit = (part: Element) => {
    // One in a theme of its own keeps it.
    if (!isPart(part) || part === swatch || (ownTheme(part) && !wearing.has(part))) return;
    const { width, height } = part.getBoundingClientRect();
    // One with no box of its own may have something in it that's seen.
    const hollow = !width && !height && [...part.children].some((child) => child.getClientRects().length);
    if (part instanceof HTMLElement && part.children.length && !wearing.has(part) && !isWhole(part) && (hollow || sizeOf(part) > most)) {
      holders.push(part);
      for (const child of part.children) visit(child);
    } else (isSeen(part) ? seen : unseen).push(part);
  };
  for (const part of document.body.children) visit(part);
  return { seen, unseen, holders };
}

/** While the page and the swatch still wear the same: which holders have a face, and a copy that looks like it. */
function copyFaces(holders: HTMLElement[]) {
  swatch ??= Object.assign(document.createElement("i"), { hidden: true, className: "bisel-theme" });
  swatch.removeAttribute("style");
  if (!swatch.isConnected) document.body.append(swatch);
  const copies = holders.map((holder) => {
    const copy = Object.assign(document.createElement("i"), { className: holder.className });
    copy.style.cssText = holder === document.body ? "background: var(--bisel-scene) var(--bisel-canvas)" : holder.style.cssText;
    return copy;
  });
  swatch.replaceChildren(...copies);
  holders.forEach((holder, at) => {
    const [looks, copied] = [lookOf(holder), lookOf(copies[at])];
    const plain = looks.get("background-color") === "rgba(0, 0, 0, 0)" && looks.get("background-image") === "none" && looks.get("box-shadow") === "none";
    // Not what it says itself, nor what a copy somewhere else can't know.
    for (const [name, look] of looks) if (plain || copied.get(name) !== look || holder.style.getPropertyValue(name)) looks.delete(name);
    if (looks.size) faces.set(holder, { copy: copies[at], told: looks });
    else copies[at].remove();
  });
}
const bareFaces = () => [...faces].filter(([holder]) => !wearing.has(holder));
function putFaces(bare: ReturnType<typeof bareFaces>) {
  const looks = bare.map(([, { copy, told }]) => lookOf(copy, told.keys()));
  bare.forEach(([holder, face], at) => {
    for (const [name, look] of looks[at]) if (face.told.get(name) !== look) holder.style.setProperty(name, look);
    face.told = looks[at];
  });
}

function put(all: Part[]) {
  all = all.filter((part) => part.isConnected);
  // All reads, then all writes. Words take their colour from the body, where the theme has already been worked out.
  const { color } = getComputedStyle(document.body);
  const inked = all.map((part) => wearing.has(part) ? part.dataset.dressed === "ink" : getComputedStyle(part.parentElement!).color === color);
  all.forEach((part, at) => {
    if (!wearing.has(part)) {
      part.dataset.dressed = inked[at] ? "ink" : "";
      if (!part.classList.contains("bisel-theme")) {
        part.dataset.lent = "";
        part.classList.add("bisel-theme");
      }
    }
    wearing.set(part, goal);
    lend(part);
  });
}
const lend = ({ style }: Part) => {
  for (const [name, value] of goal) if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
};

/** The page wears it, and nothing needs to by itself any more. */
function takeOver() {
  stop();
  watch?.disconnect();
  const { style } = document.documentElement;
  for (const [name, value] of goal) if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
  for (const part of wearing.keys()) {
    for (const [name] of goal) part.style.removeProperty(name);
    if ("lent" in part.dataset) part.classList.remove("bisel-theme");
    delete part.dataset.lent;
    delete part.dataset.dressed;
  }
  wearing.clear();
  for (const [holder, { told }] of faces) for (const name of told.keys()) holder.style.removeProperty(name);
  faces.clear();
  swatch?.replaceChildren();
}

function rest() {
  const { seen, unseen } = parts(SOME);
  const left = [...seen, ...unseen].filter((part) => wearing.get(part) !== goal);
  const some = () => {
    const now: Part[] = [];
    for (let count = 0; left.length && count < SOME; count += sizeOf(now[now.length - 1]) + 1) now.push(left.shift()!);
    put(now);
    if (left.length) return void (frame = requestAnimationFrame(some));
    putFaces(bareFaces());
    whenAway();
  };
  frame = requestAnimationFrame(some);
}

const ownTheme = (part: Part) => part.style.getPropertyValue("--bisel-hue") !== "";
/** What's put on the page meanwhile wears it as well, and what's drawn again keeps it. */
let watch: MutationObserver | undefined;
const keepUp = () => {
  watch ??= new MutationObserver((all) => {
    const added = new Set<Part>();
    for (const { type, target, addedNodes } of all) {
      if (type === "attributes") {
        if (isPart(target) && "lent" in target.dataset && !target.classList.contains("bisel-theme")) target.classList.add("bisel-theme");
      } else for (const node of addedNodes) if (isPart(node) && !swatch!.contains(node) && !node.closest("[data-dressed]") && !ownTheme(node)) added.add(node);
    }
    if (added.size) put([...added]);
  });
  watch.observe(document.body, { childList: true, subtree: true, attributeFilter: ["class"] });
};

/** Since when a finger or a button of the mouse has been down. 0 when none is. */
export let pressed = 0;
if (typeof document !== "undefined") {
  const hold = (event: Event) => (pressed = event.type === "pointerdown" ? Date.now() : 0);
  for (const name of ["pointerdown", "pointerup", "pointercancel"]) document.addEventListener(name, hold, { capture: true, passive: true });
}

let waiting: AbortController | undefined;
/** Whatever anybody does puts it off. */
function whenAway() {
  waiting = new AbortController();
  const again = () => {
    clearTimeout(timer);
    timer = setTimeout(() => (pressed ? again() : takeOver()), AWAY);
  };
  for (const sign of ["pointermove", "pointerdown", "pointerup", "pointercancel", "keydown", "wheel", "scroll"]) addEventListener(sign, again, { capture: true, passive: true, signal: waiting.signal });
  again();
}

const stop = () => {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  waiting?.abort();
};

/** Another page is coming, and it has only the page itself to take it from. */
export const dressRest = () => wearing.size > 0 && takeOver();

/** What's seen wears it now, and the rest of the page in a moment, or once this is over. */
export function dress(values: object, over?: Promise<unknown>) {
  stop();
  goal = Object.entries(values).map(([name, value]) => [name, String(value)]);
  // The smaller parts of what follows have more of them.
  if (!faces.size) copyFaces(parts(SOME).holders);
  const { seen } = parts(MOST);
  const facing = bareFaces().filter(([holder]) => holder === document.body || isSeen(holder));
  put(seen);
  lend(swatch!);
  putFaces(facing);
  keepUp();
  const mine = goal;
  const soon = () => goal === mine && wearing.size && (timer = setTimeout(rest, STILL));
  if (over) over.then(soon, soon);
  else soon();
}

/** The whole page wears it, now. */
export function dressAll(values: object) {
  goal = Object.entries(values).map(([name, value]) => [name, String(value)]);
  takeOver();
}
