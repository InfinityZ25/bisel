"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

import { cn } from "../lib/cn.js";
import { both } from "../lib/events.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { Check } from "../lib/icons.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";

import { useField, useFormReset } from "./field.js";

export type PinInputProps = Omit<ComponentProps<"input">, "type" | "size" | "value" | "defaultValue" | "onChange" | "maxLength"> & {
  /** How many characters the code has. */
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Once every box is full. Answer whether it's right, now or later: at false
   * it shakes once and empties, at true it settles into a tick.
   */
  onComplete?: (code: string) => boolean | void | Promise<boolean | void>;
  /** Leaves a wider space after every so many boxes: 3 for 123 456. */
  every?: number;
  /** Shows dots, for a code that is always the same. */
  mask?: boolean;
  /** Takes letters too, and writes them as capitals. */
  letters?: boolean;
};

type State = "typing" | "checking" | "wrong" | "right";

/** One box. It remembers its character for as long as that takes to leave. */
function Box({ char, on, mask }: { char: string; on: boolean; mask: boolean }) {
  const [shown, setShown] = useState(char);
  if (char && char !== shown) setShown(char);
  return (
    <span data-filled={char ? true : undefined} data-on={on || undefined} className="bisel-pin-box">
      <span className="bisel-pin-char"><span className={mask ? "bisel-pin-dot" : undefined}>{mask ? null : shown}</span></span>
    </span>
  );
}

/**
 * A code from a message or a card, a character to a box. Underneath it's one
 * field: a phone offers the code it was sent, and pasting fills it all.
 */
export function PinInput({ length = 6, value, defaultValue, onValueChange, onComplete, every, mask = false, letters = false, disabled, className, onBeforeInput, onPaste, onMouseDown, onKeyDown, onFocus, onBlur, ref, ...props }: PinInputProps) {
  const field = useField({ ...props, disabled });
  const [own, setOwn] = useState(defaultValue ?? "");
  const code = (value ?? own).slice(0, length);
  const [at, setAt] = useState(Math.min(code.length, length - 1));
  const [focused, setFocused] = useState(false);
  const [state, setState] = useState<State>("typing");
  // Characters that come or go together do it one after another, from this box on.
  const [wave, setWave] = useState({ from: 0, by: 0 });

  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLSpanElement>(null);
  const clean = (text: string) => (letters ? text.replace(/[^\p{L}\d]/gu, "").toUpperCase() : text.replace(/\D/g, ""));
  const boxes = () => [...(root.current?.querySelectorAll<HTMLElement>(".bisel-pin-box") ?? [])];

  // The code was emptied by whoever holds it: it can be typed again.
  if (state === "right" && code.length < length) setState("typing");
  if (at > code.length) setAt(code.length);

  const shake = useRef<LiveSpring>(null);
  useIsomorphicLayoutEffect(() => {
    const spring = createSpring(0, (x) => root.current?.style.setProperty("--shake", `${x.toFixed(2)}px`), 0.05);
    shake.current = spring;
    return () => spring.stop();
  }, []);
  const invalid = Boolean(field["aria-invalid"]) && field["aria-invalid"] !== "false";
  const refuse = () => shake.current?.to(0, { velocity: 1100, response: 0.17, damping: 0.2 });
  // An error that comes from outside shakes it as well, the moment it comes.
  const knew = useRef(invalid);
  useEffect(() => {
    if (invalid && !knew.current && state !== "wrong") refuse();
    knew.current = invalid;
  }, [invalid, state]);

  // The frame goes to the box that's next. It has no place to come from when the focus has only just arrived.
  const shown = focused && state !== "right" && state !== "checking";
  const wasShown = useRef(false);
  useIsomorphicLayoutEffect(() => {
    if (!shown) return void (wasShown.current = false);
    const box = boxes()[at];
    if (!frame.current || !box) return;
    frame.current.toggleAttribute("data-instant", !wasShown.current);
    frame.current.style.width = `${box.offsetWidth}px`;
    frame.current.style.translate = `${box.offsetLeft}px 0`;
    wasShown.current = true;
  }, [at, shown, length, every]);
  // What's in the box is selected, so typing replaces it.
  useIsomorphicLayoutEffect(() => {
    if (focused) input.current?.setSelectionRange(at, at < code.length ? at + 1 : at);
  }, [at, code, focused]);

  const latest = useRef(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (next: string, place: number) => {
    const by = next.length - code.length;
    if (Math.abs(by) !== 1) setWave(by > 0 ? { from: code.length, by: 1 } : { from: code.length - 1, by: -1 });
    else setWave({ from: 0, by: 0 });
    setAt(Math.min(place, length - 1));
    if (next === code) return;
    setOwn(next);
    onValueChange?.(next);
    clearTimeout(timer.current);
    setState("typing");
    const turn = ++latest.current;
    if (next.length < length) return;
    const answer = (right: boolean | void) => {
      if (turn !== latest.current) return;
      if (right === undefined) return setState("typing");
      setState(right ? "right" : "wrong");
      if (right) return settle();
      refuse();
      // Long enough to see which code it was.
      timer.current = window.setTimeout(() => {
        if (turn !== latest.current) return;
        setWave({ from: length - 1, by: -1 });
        setOwn("");
        onValueChange?.("");
        setAt(0);
      }, 480);
    };
    const result = onComplete?.(next);
    if (result instanceof Promise) {
      setState("checking");
      result.then(answer, () => answer(undefined));
    } else answer(result);
  };
  useFormReset(input, () => {
    clearTimeout(timer.current);
    latest.current += 1;
    setState("typing");
    // A code the page keeps is the page's to put back.
    if (value !== undefined && defaultValue === undefined) return;
    const first = (defaultValue ?? "").slice(0, length);
    setWave({ from: 0, by: 0 });
    setOwn(first);
    setAt(Math.min(first.length, length - 1));
    if (first !== code) onValueChange?.(first);
  });
  /** Where each box has to go to meet the others in the middle. */
  const settle = () => {
    const middle = (root.current?.offsetWidth ?? 0) / 2;
    for (const box of boxes()) box.style.setProperty("--to", `${middle - box.offsetLeft - box.offsetWidth / 2}px`);
  };

  const wider = (index: number) => (every && index > 0 && index % every === 0) || undefined;
  const busy = state === "checking" || state === "right";
  return (
    <span
      ref={root}
      dir="ltr"
      data-state={state === "typing" && invalid ? "wrong" : state}
      data-disabled={field.disabled || undefined}
      className={cn("bisel-pin", className)}
      style={{ "--count": length } as React.CSSProperties}
    >
      {/* As wide as the row would like to be, and free to be narrower. */}
      <span aria-hidden className="bisel-pin-measure">{Array.from({ length }, (_, index) => <span key={index} data-gap={wider(index)} />)}</span>
      <span aria-hidden className="bisel-pin-row">
        {Array.from({ length }, (_, index) => (
          <span key={index} data-gap={wider(index)} className="bisel-pin-place" style={{ "--i": index, "--wait": wave.by ? Math.max(0, (index - wave.from) * wave.by) : 0 } as React.CSSProperties}>
            <Box char={code[index] ?? ""} on={shown && index === at} mask={mask} />
          </span>
        ))}
        <span ref={frame} data-shown={shown || undefined} className="bisel-pin-frame">{shown && !code[at] && <span key={at} className="bisel-pin-caret" />}</span>
        <span className="bisel-pin-tick"><Check /></span>
      </span>
      <input
        ref={useMergedRefs(input, ref)}
        type={mask ? "password" : "text"}
        inputMode={letters ? "text" : "numeric"}
        autoComplete="one-time-code"
        autoCapitalize={letters ? "characters" : "off"}
        autoCorrect="off"
        spellCheck={false}
        pattern={`${letters ? "[\\p{L}\\d]" : "\\d"}{${length}}`}
        value={code}
        readOnly={busy}
        aria-busy={state === "checking" || undefined}
        onBeforeInput={both(onBeforeInput, (event) => {
          // A character that can't be in the code mustn't take the place of one that is.
          const { data } = event as unknown as { data: string | null };
          if (data && !clean(data)) event.preventDefault();
        })}
        onChange={(event) => {
          const { value: raw, selectionStart } = event.target;
          set(clean(raw).slice(0, length), clean(raw.slice(0, selectionStart ?? raw.length)).length);
        }}
        onPaste={both(onPaste, (event) => {
          event.preventDefault();
          const text = clean(event.clipboardData.getData("text"));
          if (event.currentTarget.readOnly || !text) return;
          // A whole code takes every box, wherever the caret was.
          const next = text.length >= length ? text.slice(0, length) : (code.slice(0, at) + text + code.slice(at + text.length)).slice(0, length);
          set(next, text.length >= length ? length : at + text.length);
        })}
        onMouseDown={both(onMouseDown, (event) => {
          event.preventDefault();
          event.currentTarget.focus();
          const places = boxes().map((box) => box.getBoundingClientRect());
          const pressed = places.findLastIndex((box) => event.clientX >= box.left);
          setAt(Math.min(Math.max(0, pressed), code.length, length - 1));
        })}
        onKeyDown={both(onKeyDown, (event) => {
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: code.length }[event.key];
          if (to === undefined) return;
          event.preventDefault();
          setAt(Math.max(0, Math.min(to, code.length, length - 1)));
        })}
        onFocus={both(onFocus, () => setFocused(true))}
        onBlur={both(onBlur, () => setFocused(false))}
        className="bisel-pin-input"
        {...field}
        aria-invalid={state === "wrong" || invalid || undefined}
      />
    </span>
  );
}
