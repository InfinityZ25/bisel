/*
 * Finds the elements in a page's HTML, as a browser would, without making a
 * document of it. What isn't one of ours comes out as it went in, to the
 * letter. Where the page doesn't close what it opens, or puts a thing where
 * HTML can't have it, the element is left as it was written: whatever the
 * browser makes of it, the script draws from that.
 */
import { decodeHTML, decodeHTMLAttribute } from "entities/decode";

import { DRAWN } from "./browser.js";

const words = (text: string) => new Set(text.split(" "));
/** These have nothing in them and no end. */
const VOID = words("area base br col embed hr img input link meta param source track wbr");
/** What's in these is text, whatever it looks like. */
const TEXT = words("script style textarea title xmp iframe noembed noframes");
/** What can't be in another of its kind, however deep: what ends an open one, and past what an open one isn't looked for. */
const APART: [name: string, ends: string, holds: string][] = [
  ["p", "address article aside blockquote center dd details dialog dir div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr li listing main menu nav ol p plaintext pre search section summary table ul xmp", "button applet caption html table td th marquee object template"],
  ["button", "button", "applet caption html table td th marquee object template"],
  ["a", "a", "applet caption td th marquee object template"],
  ["form", "form", "template"],
];
/** The same by tag, as a bit for each: the one it is, those it ends, and those it holds apart from what's outside. */
const tags = new Map<string, { is: number; ends: number; holds: number }>();
const tagOf = (name: string) => tags.get(name) ?? tags.set(name, { is: 0, ends: 0, holds: 0 }).get(name)!;
APART.forEach(([name, ends, holds], at) => {
  tagOf(name).is |= 1 << at;
  for (const each of ends.split(" ")) tagOf(each).ends |= 1 << at;
  for (const each of holds.split(" ")) tagOf(each).holds |= 1 << at;
});
export const kindsIn = (bits: number) => APART.flatMap(([name], at) => (bits & (1 << at) ? [name] : []));

/** Goes down into some markup, and tells whether a browser would read it as it's written. */
export class Nesting {
  /** What's open here, what in here would end one that's open outside, and whether something ended one that was open in here. */
  ends = 0;
  torn = 0;
  private held = 0;
  private above: { name: string; within: number; held: number }[] = [];
  constructor(public within = 0) {}
  /** Something with that in it goes here. */
  put(ends: number) {
    this.torn |= ends & this.within;
    this.ends |= ends & ~this.held;
  }
  start(name: string) {
    const tag = tags.get(name);
    if (!tag) return;
    this.put(tag.ends);
    if (!tag.is && !tag.holds) return;
    this.above.push({ name, within: this.within, held: this.held });
    this.within = (this.within & ~tag.holds) | tag.is;
    this.held |= tag.holds;
  }
  end(name: string) {
    if (this.above.at(-1)?.name !== name) return;
    const { within, held } = this.above.pop()!;
    Object.assign(this, { within, held });
  }
}

/** One that's still open is over when one of the others begins. */
const ENDED_BY: Record<string, Set<string>> = {
  li: words("li"), dt: words("dt dd"), dd: words("dt dd"), option: words("option"), optgroup: words("option optgroup"),
  td: words("td th"), th: words("td th"), tr: words("td th tr"),
  tbody: words("td th tr thead tbody tfoot caption colgroup"), thead: words("td th tr thead tbody tfoot caption colgroup"), tfoot: words("td th tr thead tbody tfoot caption colgroup"),
};
/** From inside one of these nothing outside is ended, but by the parts of a table. */
const BOUNDS = words("applet caption html td th marquee object template table");
const TABLES = words("table caption colgroup tbody thead tfoot tr td th template html body");
/** The end of one of these is the end of it wherever it began. */
const STYLES = words("a b big code em font i nobr s small strike strong tt u");
/** The end of a thing of no standing, a span or one of ours, doesn't reach past an open one of these. */
const HOLDS = words("address applet area article aside blockquote body button caption center col colgroup dd details dir div dl dt fieldset figcaption figure footer form frameset h1 h2 h3 h4 h5 h6 head header hgroup html iframe li listing main marquee menu nav noembed noframes noscript object ol p plaintext pre script search section select style summary table tbody td template textarea tfoot th thead title tr ul xmp");

export type Attribute = { name: string; value: string; /** As it's written, with the space before it. */ source: string };
/** What a label is for. It's by itself because the element with that id isn't what can be labelled: the control in it is. */
export type Label = { labels: string };
/** The end of something that never began. A browser passes over it, but it could end something that's drawn round it. */
export type Stray = { stray: string; /** What a browser makes of it. */ is: string };
export type Piece = string | Found | Label | Stray;

/** An element of ours in the page, or a <bisel-part> of one. */
export type Found = {
  tag: string;
  attributes: Attribute[];
  /** What's in it, in order. */
  pieces: Piece[];
  /** Of what's right in it: the text, whether there's any markup, whether there's an element that's drawn where the text is, and those that go elsewhere. */
  text: string;
  markup: boolean;
  elements: boolean;
  /** How many elements, parts and all. */
  count: number;
  parts: Found[];
  /** It's one of those itself. */
  isPart: boolean;
  /** All of it, as it was written. */
  source: string;
  /** Its own tag, as that was. */
  tagged: string;
  /** What's open round it that can't have another in it, and what in it would end such a one. See Nesting. */
  within: number;
  ends: number;
  /** It's in a field, which has a label of its own. */
  inField: boolean;
  /* Where it begins, what's in it begins, and what of it is in a piece already. */
  from: number;
  inside: number;
  at: number;
};

/** What's to be looked for: whether a tag is one of ours, and which of its children say how a piece of it is. */
export type Known = (tag: string) => { takes?: string[]; control?: boolean } | undefined;

const isLetter = (code: number) => (code | 32) >= 97 && (code | 32) <= 122;
const isSpace = (code: number) => code === 32 || code === 10 || code === 9 || code === 13 || code === 12;

/** Where the tag that's read from here ends, or -1 when that hasn't come. A quote only counts right after an "=". */
function endOf(html: string, from: number) {
  let state: "between" | "name" | "named" | "is" | "bare" = "between";
  for (let at = from; at < html.length; at++) {
    const code = html.charCodeAt(at);
    if (code === 62) return at + 1;
    if (isSpace(code)) state = state === "name" ? "named" : state === "bare" ? "between" : state;
    else if (state === "is" && (code === 34 || code === 39)) {
      at = html.indexOf(code === 34 ? '"' : "'", at + 1);
      if (at < 0) return -1;
      state = "between";
    } else if (state === "is") state = "bare";
    else if (state === "bare") continue;
    else if (code === 47) state = "between";
    else if (code === 61 && state !== "between") state = "is";
    else state = "name";
  }
  return -1;
}

const ATTRIBUTE = /[ \t\n\f\r/]*([^ \t\n\f\r/>][^ \t\n\f\r/>=]*)(?:[ \t\n\f\r]*=[ \t\n\f\r]*(?:"([^"]*)"|'([^']*)'|([^ \t\n\f\r>"'][^ \t\n\f\r>]*))?)?/y;
/** The attributes of a tag that's all there. Of two with one name the first counts. */
export function attributesOf(html: string, from: number, to: number) {
  const all: Attribute[] = [];
  const known = new Set<string>();
  ATTRIBUTE.lastIndex = from;
  for (let found; ATTRIBUTE.lastIndex < to - 1 && (found = ATTRIBUTE.exec(html)); ) {
    const name = found[1].toLowerCase();
    if (known.has(name)) continue;
    known.add(name);
    const value = found[2] ?? found[3] ?? found[4] ?? "";
    all.push({ name, value: value.includes("&") ? decodeHTMLAttribute(value) : value, source: found[0] });
  }
  return all;
}
export const textOf = (html: string) => (html.includes("&") ? decodeHTML(html) : html);

const ends = new Map<string, RegExp>();
/** Where the text in a <script> or a <textarea> ends. */
function endOfText(html: string, name: string, from: number) {
  if (!ends.has(name)) ends.set(name, new RegExp(`</${name}[\\s/>]`, "gi"));
  const end = ends.get(name)!;
  end.lastIndex = from;
  for (let found; (found = end.exec(html)); ) {
    // <!--<script> in a script is a script in a script, and the first end is of that one.
    const before = name === "script" ? html.lastIndexOf("<!--", found.index) : -1;
    if (before < from || !/<script[\s/>]/i.test(html.slice(before, found.index)) || html.slice(before, found.index).includes("-->")) return found.index;
  }
  return -1;
}

type Open = { name: string; found?: Found; foreign: boolean; within: number };

/** Reads a page as it comes. What's ready is in `ready`, in order, and an element is only that once all of it is there. */
export class Reader {
  private ready: Piece[] = [];
  // A label may be inside a component. Hold its outermost piece until we know
  // whether the target is a Bisel control or an ordinary HTML element.
  private sent = 0;
  private waiting = new Map<string, number>();
  private ids = new Set<string>();
  readonly controls = new Set<string>();
  private html = "";
  private at = 0;
  /** What of it is in `ready` already, or in the element that's open. */
  private done = 0;
  private open: Open[] = [];
  /** The element of ours that what's read now is in. */
  private inside?: Found;
  /** How deep it was when something began in which nothing is to be drawn. */
  private quiet = -1;

  constructor(private readonly known: Known) {}

  take() {
    const first = this.waiting.values().next().value;
    const count = first === undefined ? this.ready.length : first - this.sent;
    this.sent += count;
    return this.ready.splice(0, count);
  }

  add(html: string) {
    this.html += html;
    this.read(false);
  }
  end() {
    this.read(true);
    this.pop(0, this.html.length);
    this.flush(this.html.length);
    this.waiting.clear();
    this.html = "";
    this.at = this.done = 0;
  }

  /** Puts what's been read since the last time with the rest. */
  private flush(to: number) {
    const { inside } = this;
    if (inside) {
      if (to > inside.at) inside.pieces.push(this.html.slice(inside.at, to));
      inside.at = to;
    } else {
      if (to > this.done) this.ready.push(this.html.slice(this.done, to));
      this.done = to;
    }
  }
  /** One that wasn't closed, or not where it could be: it's as it was written, but what's in it may well be drawn. */
  private spill({ inside, pieces, parts, at }: Found) {
    this.leave();
    this.flush(inside);
    // A part is only one in the element it's of.
    for (const each of pieces) this.put(typeof each === "object" && "stray" in each ? each.stray : parts.includes(each as Found) ? (each as Found).source : each, at);
  }
  /** Back to the one round it. */
  private leave() {
    this.inside = this.open.findLast((each) => each.found)?.found;
  }
  private put(piece: Piece, to: number) {
    const { inside } = this;
    (inside?.pieces ?? this.ready).push(piece);
    if (inside) inside.at = to;
    else this.done = to;
  }

  private read(last: boolean) {
    for (;;) {
      const { html } = this;
      const open = html.indexOf("<", this.at);
      if (open < 0) {
        this.text(this.at, html.length);
        this.at = html.length;
        break;
      }
      // A tag's first few letters may still be on their way.
      if (!last && open + 1 >= html.length) break;
      const end = this.token(open, last);
      if (end < 0) break;
    }
    if (!this.inside) {
      this.flush(this.at);
      this.html = this.html.slice(this.at);
      this.at = this.done = 0;
    }
  }

  /** Whether what's read now is right in the element that's open, and not in something that's in it. */
  private get direct() {
    return this.inside && this.open.at(-1)?.found === this.inside ? this.inside : undefined;
  }
  private text(from: number, to: number) {
    if (to > from && this.direct) this.direct.text += this.html.slice(from, to);
  }

  /** Reads what begins with this "<", and says where it ends, or -1 when that hasn't come yet. */
  private token(from: number, last: boolean): number {
    const { html } = this;
    const code = html.charCodeAt(from + 1);
    const closes = code === 47;
    const first = closes ? html.charCodeAt(from + 2) : code;
    if (isLetter(first)) return closes ? this.close(from) : this.start(from, last);
    let end;
    if (code === 33 && html.startsWith("<!--", from)) {
      const [plain, odd] = [html.indexOf("-->", from + 2), html.indexOf("--!>", from + 4)];
      end = odd >= 0 && (plain < 0 || odd < plain) ? odd + 4 : plain < 0 ? -1 : plain + 3;
    } else if (code === 33 && this.open.at(-1)?.foreign && html.startsWith("<![CDATA[", from)) {
      end = html.indexOf("]]>", from);
      if (end >= 0) end += 3;
    } else if (code === 33 || code === 63 || closes) {
      // <!doctype>, or a mistake, which is a comment to a browser. A comment may only have come in part.
      if (!last && html.length < from + 9 && "<![CDATA[".startsWith(html.slice(from))) return -1;
      if (!last && "<!--".startsWith(html.slice(from))) return -1;
      end = html.indexOf(">", from) + 1 || -1;
    } else {
      // Only a "<".
      this.text(this.at, from + 1);
      return (this.at = from + 1);
    }
    if (end < 0) return -1;
    this.text(this.at, from);
    if (this.direct) this.direct.markup = true;
    return (this.at = end);
  }

  private nameAt(from: number) {
    let to = from;
    for (let code = this.html.charCodeAt(to); to < this.html.length && !isSpace(code) && code !== 47 && code !== 62; ) code = this.html.charCodeAt(++to);
    return this.html.slice(from, to).toLowerCase();
  }

  private start(from: number, last: boolean): number {
    const { html, open } = this;
    const name = this.nameAt(from + 1);
    const after = from + 1 + name.length;
    const end = endOf(html, after);
    if (end < 0) return -1;
    const foreign = open.at(-1)?.foreign ?? false;
    let stop = end;
    const isText = !foreign && TEXT.has(name);
    if (isText) {
      const over = endOfText(html, name, end);
      stop = over < 0 ? -1 : endOf(html, over + 2 + name.length);
      if (stop < 0 && !last) return -1;
      if (stop < 0) stop = html.length;
    }
    this.text(this.at, from);
    this.at = stop;
    if (!foreign) this.make(name, from);
    const within = open.at(-1)?.within ?? 0;
    const inside = this.direct;
    if (inside) inside.markup = true, inside.count++;
    const alone = html.charCodeAt(end - 2) === 47 && !/=[^\s"']*\/$/.test(html.slice(after, end - 1));

    const quiet = this.quiet >= 0;
    const attrs = !quiet && /[\s/]id\s*=/i.test(html.slice(after, end)) ? attributesOf(html, after, end) : undefined;
    const id = attrs?.find((each) => each.name === "id")?.value;
    if (id) {
      this.ids.add(id);
      this.waiting.delete(id);
    }
    if (!quiet && !foreign && name.startsWith("bisel-") && name !== "bisel-slot") {
      const named = name === "bisel-part";
      const known = named ? {} : this.known(name);
      const attributes = attrs ?? attributesOf(html, after, end);
      const isDrawn = attributes.some((each) => each.name === DRAWN);
      const isPart = Boolean(inside && !inside.isPart && (named || this.known(inside.tag)?.takes?.includes(name)));
      // A part that isn't right in one of ours is nobody's, and nothing in it is drawn.
      if (known && !isDrawn && (!named || isPart)) {
        const found: Found = { tag: name, attributes, pieces: [], text: "", markup: false, elements: false, count: 0, parts: [], isPart, source: "", tagged: html.slice(from, end), within, ends: 0, inField: open.some((each) => each.name === "bisel-field"), from, inside: end, at: end };
        if (id && known.control && !found.inField) this.controls.add(id);
        this.flush(from);
        if (isPart) inside!.parts.push(found);
        else if (inside) inside.elements = true;
        this.inside = found;
        open.push({ name, found, foreign, within });
        // Written in one tag, as in a template: it's closed. A browser wouldn't know, and what comes back is.
        if (alone) this.finish(found, end);
        return end;
      }
      if (inside) inside.elements = true;
      if (alone) return end;
      open.push({ name, foreign, within });
      if (isDrawn || named) this.quiet = open.length;
      return end;
    }
    if (inside) inside.elements = true;
    if (name === "label" && !quiet) this.label(from, after, end);
    const isDrawing = name === "svg" || name === "math";
    if (isText || VOID.has(name) || ((foreign || isDrawing) && alone)) return stop;
    const { is, holds } = tags.get(name) ?? { is: 0, holds: 0 };
    open.push({ name, foreign: isDrawing || (foreign && !/^(?:foreignobject|desc|title)$/.test(name)), within: (within & ~holds) | is });
    // What's in a template isn't on the page. Whoever puts it there may write in it first.
    if (name === "template" && !quiet) this.quiet = open.length;
    return stop;
  }

  /** Ends what can't go on once this begins, and an element of ours with it. */
  private make(name: string, from: number) {
    const { open } = this;
    let ends = tags.get(name)?.ends ?? 0;
    if (ends & (open.at(-1)?.within ?? 0)) {
      const kinds = kindsIn(ends);
      const at = open.findLastIndex((each) => kinds.includes(each.name));
      // A form in a form is as if it weren't there, and the end of it is the end of the other.
      if (name !== "form") this.pop(at, from);
    }
    for (let at = open.length; ends && at--; ends &= ~(tags.get(open[at].name)?.holds ?? 0)) if (open[at].found) open[at].found!.ends |= ends;
    const over = ENDED_BY[name];
    while (over?.has(open.at(-1)?.name ?? "")) this.pop(open.length - 1, from);
  }
  private pop(to: number, from: number) {
    this.flush(from);
    while (this.open.length > to) {
      const { found } = this.open.pop()!;
      if (!found) continue;
      this.spill(found);
      // One whose part isn't as it should be isn't either.
      if (this.inside?.parts.includes(found)) to = Math.min(to, this.open.length - 1);
    }
    if (this.quiet > this.open.length) this.quiet = -1;
  }

  private close(from: number): number {
    const { html, open } = this;
    const name = this.nameAt(from + 2);
    const end = endOf(html, from + 2 + name.length);
    if (end < 0) return -1;
    this.text(this.at, from);
    this.at = end;
    if (this.direct && this.direct.tag !== name) this.direct.markup = true;
    let at = open.length - 1;
    const reaches = HOLDS.has(name) || STYLES.has(name);
    const stops = !reaches ? HOLDS : TABLES.has(name) ? undefined : BOUNDS;
    while (at >= 0 && open[at].name !== name) at = !open[at].foreign && stops?.has(open[at].name) ? -1 : at - 1;
    if (at < 0) {
      // It ends nothing, and a browser passes over it. But what's drawn round it may have one of those, so it goes.
      if (this.inside) {
        this.flush(from);
        this.put({ stray: html.slice(from, end), is: name === "p" ? "<p></p>" : name === "br" ? "<br>" : "" }, end);
      }
      return end;
    }
    const { found } = open[at];
    if (found && at === open.length - 1) this.finish(found, end, from);
    else this.pop(at, from);
    return end;
  }

  /** All of it is here. */
  private finish(found: Found, end: number, inner = end) {
    this.flush(inner);
    this.open.pop();
    found.source = this.html.slice(found.from, end);
    this.leave();
    this.put(found, end);
  }

  private label(start: number, from: number, to: number) {
    const labels = attributesOf(this.html, from, to).find((each) => each.name === "for");
    // An id with anything odd in it is written in more than one way, and isn't worth it.
    if (!labels || !/^[\w:.-]+$/.test(labels.value)) return;
    const at = this.html.indexOf(labels.source, from) + labels.source.lastIndexOf(labels.value);
    if (!this.ids.has(labels.value) && !this.waiting.has(labels.value)) {
      this.flush(start);
      this.waiting.set(labels.value, this.sent + this.ready.length);
    }
    this.flush(at);
    this.put({ labels: labels.value }, at + labels.value.length);
  }
}
