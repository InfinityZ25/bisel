/*
 * Something to hand to an agent. One press copies it, the arrow beside it shows
 * what it says and where else it can go. The text isn't on the page: it's asked
 * for when a hand is on its way, and kept.
 */
import { Button, ButtonGroup, GroupButton, IconButton, Popover, cn } from "@bisel/react";
import { Check, ChevronDown, Sparkle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useRoute } from "../router.js";
import { wanted } from "./later.js";

const base = import.meta.env.BASE_URL;
const texts = new Map<string, Promise<string>>();
/** A file for agents, by its address: "prompts/button.md". */
export function textOf(address: string): Promise<string> {
  let text = texts.get(address);
  if (!text) {
    text = fetch(base + address).then((answer) => (answer.ok ? answer.text() : Promise.reject(new Error(`${address}: ${answer.status}`))));
    // Asked for again the next time, if it couldn't be had.
    text.catch(() => texts.delete(address));
    texts.set(address, text);
  }
  return text;
}
/** This page as an agent reads it. */
export const pageOf = (path: string) => (path === "/" ? "index.md" : `${path.slice(1)}.md`);

export async function copy(text: Promise<string>) {
  // Safari lets a press write to the clipboard, and no longer once it has waited for something: so it's given what will come.
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    const blob = text.then((text) => new Blob([text], { type: "text/plain" }));
    try {
      return await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
    } catch {
      // One that wants it at once.
    }
  }
  await navigator.clipboard.writeText(await text);
}

/** True for a moment after something was copied. */
export function useCopied(): [copied: boolean, say: () => void] {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!at) return;
    const timer = setTimeout(() => setAt(0), 1800);
    return () => clearTimeout(timer);
  }, [at]);
  return [at > 0, () => setAt(performance.now())];
}

const PromptPanel = wanted(() => import("./prompt-panel.js").then((part) => part.PromptPanel), <div className="h-92" />);

export type PromptProps = {
  /** Which of those in /prompts, as "button" or "effects/sound". */
  id: string;
  /** What it makes, for who can't see what it's beside. */
  about: string;
  /** Puts what's only known here in its place, like a theme's code. */
  fill?: (text: string) => string | Promise<string>;
  /** Beside an example: no edge until it's pointed at. */
  quiet?: boolean;
  /** Its icon alone until the window is wide, and on a phone only what opens it. */
  brief?: boolean;
  /** "lg" beside a large button. */
  size?: "md" | "lg";
  className?: string;
};

export function CopyPrompt({ id, about, fill = (text) => text, quiet, brief, size = "md", className }: PromptProps) {
  const [copied, say] = useCopied();
  const [open, setOpen] = useState(false);
  const route = useRoute();
  const latest = useRef(fill);
  useEffect(() => void (latest.current = fill));
  const read = () => textOf(`prompts/${id}.md`).then((text) => latest.current(text));
  const soon = () => void textOf(`prompts/${id}.md`).catch(() => {});
  // What it couldn't copy can still be read, and copied by hand.
  const press = () => void copy(read()).then(say, () => setOpen(true));
  const words = brief ? "max-lg:sr-only" : undefined;
  // Both faces are there, one over the other, so it's as wide after as before.
  const face = (
    <>
      <span className="grid items-center *:col-start-1 *:row-start-1 *:flex *:items-center *:gap-1.5 *:transition-opacity *:duration-(--bisel-duration-press)">
        <span className={cn(copied && "opacity-0")}><Sparkle aria-hidden className={cn("size-4 shrink-0", !quiet && "text-accent-ink")} /><span className={words}>Copy prompt</span></span>
        <span aria-hidden className={cn(!copied && "opacity-0")}><Check className="icon-strong size-4 shrink-0 text-good" /><span className={words}>Copied</span></span>
      </span>
      <span role="status" className="sr-only">{copied ? "Copied. Paste it in your agent." : ""}</span>
    </>
  );
  const arrow = { "aria-label": "See the prompt, and more", onPointerEnter: PromptPanel.fetch, onFocus: PromptPanel.fetch, children: <><ChevronDown aria-hidden className={cn("icon-strong size-3.5", brief && "max-sm:hidden")} />{brief && <Sparkle aria-hidden className="size-4 sm:hidden" />}</> };
  const more = (
    <Popover
      label={`Prompt: ${about}`}
      align="end"
      className="w-96 max-w-[calc(100vw-1.5rem)] p-0"
      open={open}
      onOpenChange={setOpen}
      trigger={quiet ? <IconButton label="See the prompt, and more" size="sm" tip={false} {...arrow} className={cn("text-ink-3 sm:-ms-1.5", !brief && "-ms-1.5")} /> : <GroupButton {...arrow} size={size} className="rounded-s-none! rounded-e-control px-2!" />}
    >
      {open && <PromptPanel read={read} page={pageOf(route.canonical ?? route.path)} />}
    </Popover>
  );
  return (
    <span className={cn("inline-flex shrink-0", className)} onPointerEnter={soon} onFocus={soon}>
      {quiet ? (
        <span role="group" aria-label={`Prompt: ${about}`} className="flex items-center"><Button size="sm" variant="ghost" onClick={press} className={cn("px-2.5 text-ink-3", brief && "max-sm:hidden")}>{face}</Button>{more}</span>
      ) : (
        <ButtonGroup label={`Prompt: ${about}`}><GroupButton size={size} onClick={press}>{face}</GroupButton>{more}</ButtonGroup>
      )}
    </span>
  );
}
