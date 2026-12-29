import { Kbd, cn } from "@bisel/react";
import { Search } from "lucide-react";
import { Suspense, lazy, useEffect, useId, useRef, useState } from "react";

import type { Answering } from "./command-box.js";
import { set, useStore } from "./store.js";

export const load = () => import("./command-box.js");
const Answers = lazy(() => load().then(({ Answers }) => ({ default: Answers })));
export const shut = () => set((now) => ({ open: now.open === "command" ? null : now.open }));

/**
 * One field for everything: a name, a place, or an order in your own words.
 * At a desk it's in the bar and what it answers hangs under it, with nothing
 * laid over the rest: whoever types an order has to see what it's about.
 */
export function Say() {
  const open = useStore((state) => state.open === "command");
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<HTMLElement | null>(null);
  // It comes right after the desk, before a hand can want it.
  useEffect(() => void load(), []);
  useEffect(() => {
    if (open) {
      if (document.activeElement === field.current) return;
      before.current = document.activeElement as HTMLElement | null;
      field.current?.focus();
    } else if (document.activeElement === field.current) {
      field.current?.blur();
      // Back to where the keys were, if that's still there.
      if (before.current?.isConnected) before.current.focus({ preventScroll: true });
      before.current = null;
    }
  }, [open]);
  return (
    <div className="relative mx-auto w-full max-w-104 min-w-0">
      <Box field={field} open={open} listClass="contango-answers floating-surface absolute top-full left-1/2 z-40 mt-1.5 w-[max(100%,min(28rem,calc(100vw-1.5rem)))] -translate-x-1/2 overflow-hidden rounded-float" className="field-control flex h-control-sm items-center gap-2 rounded-control ps-2.5 pe-1.5 [&_svg]:size-3.5" />
    </div>
  );
}
/** The field itself, and its answers. */
export function Box({ field, open, phone = false, className, listClass }: { field: React.RefObject<HTMLInputElement | null>; open: boolean; phone?: boolean; className: string; listClass?: string }) {
  const id = useId();
  const [text, setText] = useState("");
  const [active, setActive] = useState("");
  const answers = useRef<Answering>(null);
  useEffect(() => {
    if (!open) setText("");
  }, [open]);
  return (
    <>
      <label className={cn("w-full cursor-text text-ink-3 [&_svg]:shrink-0", className)}>
        <Search aria-hidden />
        <input
          ref={field}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onFocus={() => set({ open: "command" })}
          onBlur={() => !phone && document.hasFocus() && shut()}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
            if (event.key === "Escape" && !phone) shut();
            else if (!answers.current?.press(event.key)) return;
            event.preventDefault();
          }}
          role="combobox"
          aria-label="Find one, or type an order"
          aria-expanded={open}
          aria-controls={id}
          aria-activedescendant={open ? active : undefined}
          aria-autocomplete="list"
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go"
          placeholder="buy 100 KORR at 41.2 stop 40.8"
          className={cn("min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3", phone ? "text-title" : "text-small")}
        />
        {!phone && !open && <Kbd>⌘K</Kbd>}
      </label>
      {open && (
        <div className={listClass}>
          <Suspense fallback={<div className="h-40" />}>
            <Answers ref={answers} id={id} text={text} phone={phone} onActive={setActive} onDone={shut} onFill={(next) => {
              setText(next);
              field.current?.focus();
            }} />
          </Suspense>
        </div>
      )}
    </>
  );
}
