"use client";

import { useRef, useState, type ComponentProps, type MouseEvent } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { useMergedRefs } from "../lib/refs.js";

import { Settle } from "./face.js";
import { Swap } from "./motion.js";
import { useWords } from "./provider.js";

export type VeilProps = Omit<ComponentProps<"span">, "children"> & {
  /** What's kept from sight, as you'd print it. */
  children: string;
  /** What it is, for whoever has the page read aloud: "the account number". */
  label: string;
  /** Whether it can be read. Given without `onShownChange`, something else shows it, and it isn't a button. */
  shown?: boolean;
  /** Whether it starts out that way, when nobody else keeps count. */
  defaultShown?: boolean;
  /** Someone asked to see it, or to have it hidden again. */
  onShownChange?: (shown: boolean) => void;
};

/*
 * What stands in for a letter is nearly as wide as it, so that what's beside it
 * stays put. Decode has more signs to choose from, because there each has a
 * cell of its own.
 */
const alike: [RegExp, string][] = [
  [/\d/, "4720935186"],
  [/[ijlI]/, "lij"],
  [/[tfr]/, "trf"],
  [/[mwMW]/, "mw"],
  [/\p{Lu}/u, "BDPRSUVKEA"],
  [/[ckszvxy]/, "xkvscyz"],
  [/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u, "田国目回"],
  [/\p{L}/u, "ahnuedo"],
];

/** Something with the same shape. Which sign goes where depends on the place and never on the letter, so there's no way back from it. */
const standIn = (text: string) =>
  [...text].map((sign, at) => {
    const signs = alike.find(([one]) => one.test(sign.normalize("NFD")[0]))?.[1];
    return signs ? signs[(at * 31 + 1) % signs.length] : sign;
  }).join("");

const veilWords = { hideIt: say.hideIt, notShown: say.notShown, showIt: say.showIt };

/**
 * A value that's kept from sight until someone asks for it: an address, a
 * number, a balance, on a screen others can see. Press it and it comes clear,
 * press it again and it's gone. What's behind the blur is only something of the
 * same shape. The value itself isn't in the page until it's shown, so it can't
 * be found, copied, read aloud or made out in a picture of the screen. Whoever
 * may never see it shouldn't be sent it.
 */
export function Veil({ children, label, shown, defaultShown = false, onShownChange, className, onClick, ref, ...props }: VeilProps) {
  const t = useWords(veilWords);
  const root = useRef<HTMLSpanElement>(null);
  const [own, setOwn] = useState(defaultShown);
  const on = shown ?? own;
  const asks = shown === undefined || onShownChange !== undefined;
  const press = (event: MouseEvent<HTMLSpanElement>) => {
    // Whoever has just drawn across the value wants to take it along, not to have it gone.
    if (on && !(event.target as Element).closest("button") && getSelection()?.toString()) return;
    // So that a row or a link around it leaves this one alone.
    event.preventDefault();
    setOwn(!on);
    onShownChange?.(!on);
  };
  return (
    <Settle watch={String(on)} side="width" loose element={() => root.current}>
      <span ref={useMergedRefs(root, ref)} data-shown={on || undefined} data-asks={asks || undefined} onClick={asks ? both(onClick, press) : onClick} className={cn("bisel-veil", className)} {...props}>
        {/* Before the value, so that's what is read next. While it's shown the pointer goes through to the words, which can be selected. */}
        {asks ? <button type="button" aria-label={on ? t.hideIt(label) : t.showIt(label)} className="bisel-veil-button focus-ring rounded-mark" /> : !on && <span className="sr-only">{t.notShown(label)}</span>}
        <span aria-live={asks ? "polite" : undefined} className="bisel-veil-words">
          <Swap as="span" id={String(on)}>{on ? children : <span aria-hidden data-stand-in={standIn(children)} className="bisel-veil-cover" />}</Swap>
        </span>
      </span>
    </Settle>
  );
}
