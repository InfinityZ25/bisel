import { cn, createSpring, type LiveSpring, still, useComings } from "@bisel/react";
import { Delete } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

import { useMoney } from "./money.js";

/** What's been typed, as cents. */
export const centsOf = (text: string) => {
  const [whole = "", part = ""] = text.split(".");
  return Number(whole || 0) * 100 + Number(part.padEnd(2, "0").slice(0, 2) || 0);
};
/** Keeps what can be an amount: up to six figures, one point and two after it. */
export function tidy(typed: string) {
  const plain = typed.replace(",", ".").replace(/[^\d.]/g, "");
  const at = plain.indexOf(".");
  const whole = (at < 0 ? plain : plain.slice(0, at)).replace(/^0+(?=\d)/, "").slice(0, 6);
  return at < 0 ? whole : `${whole || "0"}.${plain.slice(at + 1).replace(/\./g, "").slice(0, 2)}`;
}

/** Each character is itself for as long as it's there, so only what's typed or taken away moves. */
function charsOf(text: string, currency: string) {
  const [whole, part] = (text || "0").split(".");
  const chars = [{ key: "currency", char: currency }];
  [...whole].forEach((char, index) => {
    if (index && (whole.length - index) % 3 === 0) chars.push({ key: `comma ${index}`, char: "," });
    chars.push({ key: text ? `whole ${index}` : "nothing", char });
  });
  if (part !== undefined) chars.push({ key: "point", char: "." }, ...[...part].map((char, index) => ({ key: `part ${index}`, char })));
  return chars;
}

export type BigAmountProps = {
  text: string;
  onText: (text: string) => void;
  onEnter: () => void;
  /** Goes up each time it has to say no. */
  refused: number;
  /** While it can still be changed. */
  editable: boolean;
  /** It has all left, and so does the room it took. */
  gone: boolean;
  line: RefObject<HTMLDivElement | null>;
  input: RefObject<HTMLInputElement | null>;
  describedBy: string;
  wrong: boolean;
};

/**
 * The amount, as large as there's room for. What's drawn is a picture of a
 * field that's really there, so a keyboard, a screen reader and the keys under
 * it all write in the same place.
 */
export function BigAmount({ text, onText, onEnter, refused, editable, gone, line, input, describedBy, wrong }: BigAmountProps) {
  const money = useMoney();
  const frame = useRef<HTMLDivElement>(null);
  const quiet = still();
  const chars = useComings(charsOf(text, money.currency), quiet, 220);

  // It shrinks as it gets longer. Its own width moves smoothly, so this does too.
  useLayoutEffect(() => {
    const fit = () => line.current?.style.setProperty("--fit", String(Math.min(1, frame.current!.clientWidth / Math.max(1, line.current.offsetWidth))));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(line.current!);
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, [line]);

  const shake = useRef<LiveSpring>(null);
  useEffect(() => {
    const spring = createSpring(0, (x) => frame.current?.style.setProperty("translate", `${x.toFixed(2)}px 0`), 0.05);
    shake.current = spring;
    return () => spring.stop();
  }, []);
  const known = useRef(refused);
  useEffect(() => {
    if (known.current !== refused) shake.current?.to(0, { velocity: 900, response: 0.18, damping: 0.24 });
    known.current = refused;
  }, [refused]);

  return (
    <div className="relative">
      <div ref={frame} aria-hidden className={cn("tern-amount", wrong ? "text-bad" : text ? "text-ink" : "text-ink-3")} data-quiet={quiet || undefined} data-gone={gone || undefined}>
        <div ref={line} className="tern-amount-line">
          {chars.map((each) => <span key={each.key} data-enter={each.entering || undefined} data-leave={each.leaving || undefined} className="tern-char"><span>{each.char}</span></span>)}
          {editable && <span className="tern-caret" />}
        </div>
      </div>
      <input
        ref={input}
        aria-label={`Amount, in ${money.currency === "€" ? "euros" : money.currency}`}
        aria-describedby={describedBy}
        aria-invalid={wrong || undefined}
        // The keys under it do the typing on a phone.
        inputMode="none"
        autoComplete="off"
        value={text}
        placeholder="0"
        readOnly={!editable}
        tabIndex={editable ? undefined : -1}
        onChange={(event) => onText(tidy(event.target.value))}
        onKeyDown={(event) => event.key === "Enter" && editable && onEnter()}
        className="tern-amount-input"
      />
    </div>
  );
}

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"];

/** Keys for a thumb. They answer as they're touched, and light up for the real ones too. */
export function Keypad({ text, onText, onRefuse, input }: { text: string; onText: (text: string) => void; onRefuse: () => void; input: RefObject<HTMLInputElement | null> }) {
  const latest = useRef(text);
  latest.current = text;
  const [lit, setLit] = useState<string | null>(null);
  const timer = useRef(0);
  const running = useRef(0);
  useEffect(() => {
    const field = input.current;
    if (!field) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key === "Backspace" ? "back" : event.key === "," ? "." : event.key;
      if (!keys.includes(key)) return;
      setLit(key);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setLit(null), 130);
    };
    field.addEventListener("keydown", onKeyDown);
    return () => {
      field.removeEventListener("keydown", onKeyDown);
      clearTimeout(timer.current);
      clearTimeout(running.current);
    };
  }, [input]);

  const press = (key: string) => {
    const now = latest.current;
    const next = key === "back" ? now.slice(0, -1) : tidy(now + key);
    if (next === now) return key !== "back" && !(key === "0" && !now) ? onRefuse() : undefined;
    latest.current = next;
    onText(next);
  };
  const letGo = () => clearTimeout(running.current);
  return (
    <div role="group" aria-label="Keypad" className="grid grid-cols-3 gap-1">
      {keys.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={key === "back" ? "Delete" : key === "." ? "Point" : undefined}
          data-lit={lit === key || undefined}
          onMouseDown={(event) => event.preventDefault()}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            press(key);
            if (key !== "back") return;
            // Held, it goes on.
            const again = () => {
              press("back");
              running.current = window.setTimeout(again, 70);
            };
            running.current = window.setTimeout(again, 420);
          }}
          onPointerUp={letGo}
          onPointerLeave={letGo}
          onPointerCancel={letGo}
          onClick={(event) => event.detail === 0 && press(key)}
          className="press focus-ring-inset grid h-[clamp(2.75rem,7dvh,3.5rem)] cursor-pointer touch-manipulation place-items-center rounded-control text-heading font-medium text-ink tabular-nums select-none hover:bg-surface-2 active:bg-surface-3 data-lit:bg-surface-3"
        >
          {key === "back" ? <Delete aria-hidden className="size-6 text-ink-2" /> : key}
        </button>
      ))}
    </div>
  );
}
