"use client";

import { useEffect, useRef, type ComponentProps } from "react";

import { cn } from "../lib/cn.js";
import { useMergedRefs } from "../lib/refs.js";

const named: Record<string, string> = { "⌘": "Meta", "⌃": "Control", Ctrl: "Control", "⇧": "Shift", "⌥": "Alt", "↵": "Enter", "⏎": "Enter", "⌫": "Backspace", "⇥": "Tab", Esc: "Escape", Space: " ", "↑": "ArrowUp", "↓": "ArrowDown", "←": "ArrowLeft", "→": "ArrowRight" };

export type KbdProps = ComponentProps<"kbd"> & {
  /** Goes down when the real key does. It knows the key from what's written on it; for any other, say its name as the browser does: "Escape", "F2". */
  listen?: boolean | string;
};

/** A key, or a combination, that does what the thing beside it does. */
export function Kbd({ listen = false, className, ref, ...props }: KbdProps) {
  const cap = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = cap.current;
    if (!listen || !element) return;
    const text = element.textContent?.trim() ?? "";
    const key = (typeof listen === "string" ? listen : (named[text] ?? text)).toLowerCase();
    const down = (event: KeyboardEvent) => event.key?.toLowerCase() === key && element.setAttribute("data-down", "");
    const up = (event?: Event) => {
      // A Mac never says that a key came up while Command was held.
      const released = (event as KeyboardEvent | undefined)?.key;
      if (!released || released === "Meta" || released.toLowerCase() === key) element.removeAttribute("data-down");
    };
    const away = () => up();
    document.addEventListener("keydown", down, true);
    document.addEventListener("keyup", up, true);
    addEventListener("blur", away);
    return () => {
      document.removeEventListener("keydown", down, true);
      document.removeEventListener("keyup", up, true);
      removeEventListener("blur", away);
    };
  }, [listen]);
  return (
    <kbd
      ref={useMergedRefs(cap, ref)}
      className={cn("inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-mark border border-line-strong bg-surface-2 px-1 font-sans text-micro font-medium text-ink-3 shadow-[0_1px_0_var(--bisel-line-strong)] transition-[translate,box-shadow,background-color,color] duration-(--bisel-duration-press) data-down:translate-y-px data-down:bg-accent-soft data-down:text-accent-ink data-down:shadow-none data-down:duration-0", className)}
      {...props}
    />
  );
}
