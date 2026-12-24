import { positionOf, type Account, type Draft, type Side } from "./account.js";
import { OPENS, SECONDS } from "./day.js";
import { intervals, type Interval } from "./feed.js";
import { instruments, tidy, type Instrument } from "./names.js";

/*
 * What somebody types, as something to do: "buy 100 KORR at 41.2 stop 40.8",
 * "close half korr", "back to 10:30". It reads the words in any order they
 * make sense in. What it can't read it says, and does nothing: here a guess
 * costs money.
 */

export type Said =
  | { do: "order"; draft: Draft; /** What was left for us to choose. */ assumed: string[] }
  | { do: "close"; code: string | null; share: number }
  | { do: "protect"; code: string; closing: "stop" | "target"; price: number }
  | { do: "cancel"; code: string | null }
  | { do: "show"; code: string; interval?: Interval }
  | { do: "alert"; code: string; price: number }
  | { do: "speed"; speed: number }
  | { do: "look"; second: number | null }
  | { do: "run"; running: boolean }
  /** Something's missing, or can't be read. */
  | { do: "ask"; about: string };
const ask = (about: string): Said => ({ do: "ask", about });

const buying = new Set(["buy", "b", "long", "bid", "get"]);
const selling = new Set(["sell", "s", "short", "offer"]);
const closing = new Set(["close", "flatten", "flat", "out", "exit"]);
const ringing = new Set(["alert", "tell", "ring", "warn"]);
/** Words that say nothing we have to know. */
const noise = new Set(["of", "the", "me", "please", "for", "to", "a", "an", "and", "with", "when", "if", "is", "on", "in", "my", "it", "gets", "goes", "shares", "pieces", "worth"]);

/** A count: 100, 2k, 1,500. Half the world writes a comma where the other half has a point, so one that doesn't have three figures after it is a point. */
const number = (word: string | undefined): number | null => {
  const found = word?.replace("¤", "").match(/^(\d[\d,]*(?:\.\d+)?|\.\d+)(k|m)?$/i);
  if (!found) return null;
  const [, figures, many] = found;
  const plain = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(figures) ? figures.replaceAll(",", "") : figures.replace(",", ".");
  return Number.isFinite(Number(plain)) ? Number(plain) * ({ k: 1e3, m: 1e6 }[many?.toLowerCase() ?? ""] ?? 1) : null;
};
/** A price. Nothing here costs a thousand, so a comma in one is a point, unless there's a point as well. */
const cost = (word: string | undefined): number | null => {
  const figures = word?.replace("¤", "");
  if (!figures || !/^(\d[\d,]*(?:\.\d+)?|\.\d+)$/.test(figures)) return null;
  const plain = Number(figures.includes(".") ? figures.replaceAll(",", "") : figures.replace(",", "."));
  return Number.isFinite(plain) && plain > 0 ? plain : null;
};
const share = (word: string | undefined) => {
  const found = word?.match(/^(\d+(?:[.,]\d+)?|\.\d+)%$/);
  return found ? Number(found[1].replace(",", ".")) / 100 : null;
};
const plain = (text: string) => text.toLowerCase().replace(/[’']/g, "");

/** Whom a word means: a code, the beginning of one, or part of a name. */
export function find(word: string): Instrument | undefined {
  const asked = plain(word);
  if (asked.length < 2) return undefined;
  return instruments.find(({ code }) => code.toLowerCase() === asked)
    ?? instruments.find(({ code }) => code.toLowerCase().startsWith(asked))
    ?? (asked.length > 3 ? instruments.find(({ name }) => plain(name).split(/[\s&,-]+/).some((part) => part.startsWith(asked))) : undefined);
}
/** Whom the words from here on mean, and how many of them it took: a name may have three. */
function findFrom(words: string[], at: number): { one: Instrument; words: number } | undefined {
  for (const many of [3, 2]) {
    const said = plain(words.slice(at, at + many).join(" "));
    const one = at + many <= words.length && instruments.find(({ name }) => plain(name).replaceAll(",", "").startsWith(said));
    if (one) return { one, words: many };
  }
  const one = find(words[at]);
  return one && { one, words: 1 };
}
const timeOf = (word: string | undefined): number | null => {
  const found = word?.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!found || Number(found[2]) > 59) return null;
  return Number(found[1]) * 3600 + Number(found[2]) * 60 - OPENS;
};
const nobody = (word: string) => ask(`There’s nothing here called ${word.toUpperCase()}.`);
const strange = (words: string[]) => ask(`I don’t know what “${words.join(" ")}” is.`);

/** Prices now, and what's chosen on the screen: whoever says "buy 100" means that one. */
export type Around = { account: Account; focus: string; priceOf: (code: string) => number };

/** What's read out of the words after the first: whom it's about, a share of it, and whatever's left. */
function whom(words: string[]): { one?: Instrument; part?: number; all: boolean; left: string[] } {
  const found: ReturnType<typeof whom> = { all: false, left: [] };
  for (let at = 0; at < words.length; at += 1) {
    const word = plain(words[at]);
    const percent = share(word);
    if (word === "all" || word === "everything") found.all = true;
    else if (word === "half") found.part = 0.5;
    else if (percent !== null) found.part = percent;
    else if (noise.has(word)) continue;
    else {
      const name = found.one ? undefined : findFrom(words, at);
      if (name) [found.one, at] = [name.one, at + name.words - 1];
      else if (!found.one || find(word) !== found.one) found.left.push(words[at]);
    }
  }
  return found;
}

export function understand(text: string, around: Around): Said | null {
  const { account, focus, priceOf } = around;
  const words = text.trim().replace(/([<>=@])\s*(?=[\d¤.])/g, " $1 ").split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const first = plain(words[0]);
  const rest = words.slice(1);

  // "Stop" by itself, or "stop the market", is the clock. With a price it's a stop.
  if (["stop", "pause", "wait"].includes(first) && rest.every((word) => ["the", "market", "clock", "it"].includes(plain(word)))) return { do: "run", running: false };
  if (["go", "run", "start", "play"].includes(first) && !rest.length) return { do: "run", running: true };
  if (["now", "live"].includes(first) && !rest.length) return { do: "look", second: null };
  if (["back", "at", "rewind", "look"].includes(first) || timeOf(first) !== null) {
    const second = words.map(timeOf).find((at) => at !== null);
    if (second !== undefined && second !== null) return second >= 0 && second <= SECONDS ? { do: "look", second } : ask("It’s open from 08:00 to 16:30.");
  }
  const pace = first === "speed" ? number(rest[0]?.replace(/[x×]$/i, "")) : number(first.match(/^(\d+)[x×]$/)?.[1]);
  if (pace) return { do: "speed", speed: pace };

  if (["stop", "target"].includes(first)) {
    // For what's held already: "stop 40.8", "target korr 43", "stop 2%".
    const which = rest.findIndex((word) => cost(word) !== null || share(word) !== null);
    const { one, left } = whom(rest.filter((word, at) => at !== which && plain(word) !== "at"));
    if (left.length) return strange(left);
    const code = one?.code ?? focus;
    const held = positionOf(account, code);
    if (!held) return ask(`You hold no ${code}.`);
    if (which < 0) return ask(`Where should the ${first} be?`);
    const away = (first === "stop" ? -1 : 1) * Math.sign(held.quantity);
    const price = cost(rest[which]) ?? priceOf(code) * (1 + away * share(rest[which])!);
    return { do: "protect", code, closing: first as "stop" | "target", price: tidy(find(code)!, price) };
  }
  if (closing.has(first)) {
    const at = rest.findIndex((word) => ["at", "@", "="].includes(plain(word)));
    const { one, part = 1, all, left } = whom(at < 0 ? rest : rest.slice(0, at));
    if (left.length) return one ? strange(left) : nobody(left[0]);
    if (all && !one && at < 0) return { do: "close", code: null, share: 1 };
    const code = one?.code ?? focus;
    const held = positionOf(account, code);
    if (!held) return ask(`You hold no ${code}.`);
    if (at < 0) return { do: "close", code, share: Math.min(1, part) };
    // At a price it waits there, like any order.
    const price = cost(rest[at + 1]);
    if (price === null) return ask("At what price?");
    if (rest.length > at + 2) return strange(rest.slice(at + 2));
    return { do: "order", assumed: [], draft: { code, side: held.quantity > 0 ? -1 : 1, kind: "limit", quantity: Math.max(1, Math.round(Math.abs(held.quantity) * Math.min(1, part))), price: tidy(find(code)!, price) } };
  }
  if (first === "cancel") {
    const { one, left } = whom(rest);
    return left.length ? nobody(left[0]) : { do: "cancel", code: one?.code ?? null };
  }
  if (ringing.has(first)) {
    const which = rest.findIndex((word) => cost(word) !== null);
    const { one, left } = whom(rest.filter((word, at) => at !== which && !["at", "@", ">", "<", "=", "above", "below", "past", "over", "under"].includes(plain(word))));
    if (left.length) return one ? strange(left) : nobody(left[0]);
    const code = one?.code ?? focus;
    if (which < 0) return ask("At what price should it ring?");
    return { do: "alert", code, price: tidy(find(code)!, cost(rest[which])!) };
  }
  if (buying.has(first) || selling.has(first)) return order(buying.has(first) ? 1 : -1, rest, around);

  const shown = ["chart", "show", "see", "open", "look"].includes(first) ? rest : words;
  const { one, part, all, left } = whom(shown.filter((word) => !intervals.some((each) => each.toLowerCase() === word.toLowerCase())));
  const interval = shown.map((word) => intervals.find((each) => each.toLowerCase() === word.toLowerCase())).find(Boolean);
  // So many of one, and not what to do with them.
  if (one && (part !== undefined || all || left.some((word) => number(word) !== null))) return ask("Buy, sell, or close?");
  if (one && shown.length <= 4) return { do: "show", code: one.code, interval };
  if (interval && shown.length === 1) return { do: "show", code: focus, interval };
  return null;
}

/** "100 KORR at 41.2 stop 40.8", and every other way of saying it. */
function order(side: Side, words: string[], { account, focus, priceOf }: Around): Said {
  let kind: Draft["kind"] = "market";
  let one: Instrument | undefined;
  let quantity: number | undefined;
  let price: number | undefined;
  let spend: number | undefined;
  let part: number | undefined;
  const out: { stop?: number; target?: number } = {};
  const beside: { stop?: number; target?: number } = {};
  const assumed: string[] = [];
  const left: string[] = [];
  for (let at = 0; at < words.length; at += 1) {
    const word = plain(words[at]);
    // Below a price is where a buyer waits, and where a seller has had enough.
    const waits = ["at", "@", "limit", "="].includes(word) || (side > 0 ? ["under", "below", "<"] : ["over", "above", ">"]).includes(word);
    const goes = ["past", "through"].includes(word) || (side > 0 ? ["over", "above", ">"] : ["under", "below", "<"]).includes(word);
    if (waits || goes) {
      let next = at + 1;
      while (["at", "the", "@"].includes(plain(words[next] ?? ""))) next += 1;
      if (waits && plain(words[next] ?? "") === "market") {
        at = next;
        continue;
      }
      const given = cost(words[next]);
      if (given === null) return ask(words[next] ? `At what price? “${words[next]}” isn’t one.` : "At what price?");
      [price, kind, at] = [given, waits ? "limit" : "stop", next];
    } else if (["stop", "sl", "target", "tp", "take"].includes(word)) {
      const which = word === "stop" || word === "sl" ? "stop" : "target";
      let next = at + 1;
      while (["at", "loss", "profit", "@"].includes(plain(words[next] ?? ""))) next += 1;
      const [given, percent] = [cost(words[next]), share(words[next])];
      if (given === null && percent === null) return ask(words[next] ? `Where should the ${which} be? “${words[next]}” isn’t a price.` : `Where should the ${which} be?`);
      if (given === null) beside[which] = percent!;
      else out[which] = given;
      at = next;
    } else if (word === "market" || word === "now") continue;
    else if (word === "half" || word === "all") part = word === "half" ? 0.5 : 1;
    else if (share(word) !== null && share(word)! <= 1) part = share(word)!;
    else if (word.startsWith("¤") || word.endsWith("¤") || (word === "for" && number(words[at + 1]) !== null) || plain(words[at + 1] ?? "") === "worth") {
      if (word === "for") at += 1;
      const given = number(words[at]);
      if (given === null || spend !== undefined) left.push(words[at]);
      else spend = given;
    } else if (/^[\d.]/.test(word)) {
      const many = number(words[at]);
      if (many === null) return ask(`How many? “${words[at]}” isn’t a number.`);
      if (quantity === undefined && spend === undefined && part === undefined) quantity = many;
      else if (one && price === undefined && cost(words[at]) !== null) [price, kind] = [cost(words[at])!, "limit"];
      else left.push(words[at]);
    } else if (!noise.has(word)) {
      const name = findFrom(words, at);
      if (!name || (one && name.one !== one)) left.push(words[at]);
      else [one, at] = [name.one, at + name.words - 1];
    }
  }
  if (left.length) return one ? strange(left) : nobody(left[0]);
  if (!one) {
    one = find(focus)!;
    assumed.push(one.code);
  }
  const near = kind === "market" ? priceOf(one.code) : price!;
  if (part !== undefined) {
    const held = positionOf(account, one.code)?.quantity ?? 0;
    if (Math.sign(held) !== -side) return ask(side < 0 ? `You hold no ${one.code}.` : `${part === 1 ? "All" : "Half"} of what? Say how many, or ¤5,000 of it.`);
    quantity = Math.max(1, Math.round(Math.abs(held) * part));
  } else if (spend !== undefined) {
    quantity = Math.floor(spend / near);
    if (!quantity) return ask(`That’s less than one ${one.code} costs.`);
    // In lots, once there's a lot of them.
    if (quantity > one.lot) quantity = Math.floor(quantity / one.lot) * one.lot;
  } else if (quantity === undefined) {
    quantity = one.lot;
    assumed.push(`${one.lot}`);
  }
  if (quantity % 1) return ask(`They only come whole. ${Math.floor(quantity) ? `${Math.floor(quantity)} or ${Math.ceil(quantity)}` : "One"}?`);
  if (beside.stop !== undefined) out.stop = near * (1 - side * beside.stop);
  if (beside.target !== undefined) out.target = near * (1 + side * beside.target);
  const onStep = (value?: number) => (value === undefined ? undefined : tidy(one, value));
  return { do: "order", assumed, draft: { code: one.code, side, kind, quantity, price: onStep(price), stop: onStep(out.stop), target: onStep(out.target) } };
}
