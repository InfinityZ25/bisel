import { useEffect, useEffectEvent } from "react";

export type Command = "play" | "back" | "on" | "backMore" | "onMore" | "louder" | "softer" | "mute" | "full" | "subtitles" | "corner" | "lights" | "leave" | `to ${number}`;
const keys: Record<string, Command> = { " ": "play", k: "play", ArrowLeft: "back", ArrowRight: "on", j: "backMore", l: "onMore", ArrowUp: "louder", ArrowDown: "softer", m: "mute", f: "full", c: "subtitles", p: "corner", h: "lights", Escape: "leave" };
/** What's said about them, in the order a hand finds them. */
export const keyList: [keys: string[], what: string][] = [
  [["Space", "K"], "Play or pause"], [["←", "→"], "Five seconds"], [["J", "L"], "Ten seconds"], [["0", "9"], "Tenths of the film"], [["↑", "↓"], "Louder, softer"], [["M"], "Mute"], [["C"], "Subtitles"], [["F"], "The whole screen"], [["P"], "Into the corner"], [["H"], "House lights"],
];

/** Something's open over it, and Escape shuts that first. */
const covered = () => Boolean(document.querySelector(":popover-open:not([popover=manual]), dialog[open]"));

/** Escape, and nothing else: the way out of a film's page. */
export function useEscape(on: boolean, leave: () => void) {
  const told = useEffectEvent(leave);
  useEffect(() => {
    if (!on) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !covered()) told();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [on]);
}

/** What the space bar would press again. */
const PRESSED = "button, a, [role=switch]";
/** The keys everybody's fingers know. What the keys are on comes first: there, a button is still pressed with the space bar. */
export function useKeys(run: (command: Command) => void) {
  const told = useEffectEvent(run);
  useEffect(() => {
    /** What was pressed with a pointer last. The browser leaves the focus on it, but the hand has gone. */
    let pressed: Element | null = null;
    const onDown = (event: PointerEvent) => void (pressed = (event.target as Element).closest(PRESSED));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") pressed = null;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const on = event.target as HTMLElement;
      const { key } = event;
      const command = keys[key] ?? keys[key.toLowerCase()] ?? (/^\d$/.test(key) ? (`to ${Number(key)}` as const) : undefined);
      if (!command) return;
      if (on.closest("input:not([type=range]), textarea, select, [role=menu], [role=dialog]")) return;
      if (key === " " && on.closest(PRESSED) && on.closest(PRESSED) !== pressed) return;
      // The length of the film goes by the same keys as the film.
      if (key.startsWith("Arrow") && on.closest("input, [role=radiogroup], [role=slider]") && !on.closest(".noct-reel")) return;
      if (key === "Escape" && covered()) return;
      event.preventDefault();
      told(command);
    };
    addEventListener("pointerdown", onDown, true);
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("pointerdown", onDown, true);
      removeEventListener("keydown", onKey);
    };
  }, []);
}
