import { Fragment } from "react";

import type { Thread } from "./data.js";
import { lettersOf } from "./post.js";

/** Letter for letter the same length, so a place in one is the same place in the other. */
const plain = (text: string) => [...text].map((letter) => {
  const bare = letter.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return bare.length === letter.length ? bare : letter;
}).join("");
export const wordsIn = (query: string) => plain(query).split(/\s+/).filter(Boolean);

const everything = new WeakMap<Thread, string>();
/** Whether a conversation has all of the words, wherever they are in it. */
export function finds(thread: Thread, words: string[]) {
  let text = everything.get(thread);
  if (text === undefined) everything.set(thread, (text = plain([thread.who, thread.subject, ...thread.labels, ...lettersOf(thread).flatMap((letter) => [letter.text, ...(letter.files ?? []).map((file) => file.name)])].join("\n"))));
  return words.every((word) => text.includes(word));
}
export const has = (text: string, words: string[]) => words.some((word) => plain(text).includes(word));

/** The latest line with one of the words in it, from a little before it. */
export function passage(thread: Thread, words: string[]) {
  for (const { text } of lettersOf(thread).toReversed()) {
    const flat = text.replace(/\s+/g, " ");
    const at = Math.min(...words.map((word) => plain(flat).indexOf(word)).filter((place) => place >= 0));
    if (!Number.isFinite(at)) continue;
    const from = at < 24 ? 0 : flat.lastIndexOf(" ", at - 14) + 1;
    return (from ? "…" : "") + flat.slice(from);
  }
  return null;
}

/** Text with what's being looked for marked in it. */
export function Marked({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return text;
  const bare = plain(text);
  const spans: [number, number][] = [];
  for (const word of words) for (let at = bare.indexOf(word); at >= 0; at = bare.indexOf(word, at + word.length)) spans.push([at, at + word.length]);
  spans.sort((one, other) => one[0] - other[0]);
  let last = 0;
  return (
    <>
      {spans.map(([from, to]) => {
        if (from < last) return null;
        const before = text.slice(last, from);
        last = to;
        return <Fragment key={from}>{before}<mark className="rounded-[3px] bg-accent-muted text-ink">{text.slice(from, to)}</mark></Fragment>;
      })}
      {text.slice(last)}
    </>
  );
}
