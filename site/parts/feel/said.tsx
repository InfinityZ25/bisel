/* What's shared by the playground at /docs/feel: a plate with something to try on it, and the line of code that did it. */
import { Button, CopyButton, cn, getFeel, getSoundKit, setFeel, setSoundKit, sound, useFeel, type SoundKit } from "@bisel/react";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

const kinds: [RegExp, string][] = [
  [/^("[^"]*")/, "string"],
  [/^(-?\d*\.?\d+)/, "constant"],
  [/^([a-zA-Z]+)(?=\()/, "function"],
  [/^([a-zA-Z]+)/, "parameter"],
  [/^([^\w"-]+|-)/, "punctuation"],
];
function pieces(code: string) {
  const out: ReactNode[] = [];
  for (let rest = code; rest; ) {
    const [rule, kind] = kinds.find(([each]) => each.test(rest)) ?? [/^(.)/s, "punctuation"];
    const [found] = rule.exec(rest)!;
    out.push(<span key={out.length} style={{ color: `var(--code-token-${kind})` }}>{found}</span>);
    rest = rest.slice(found.length);
  }
  return out;
}

/** The call that was just made, ready to be taken away. */
export const Said = ({ children, className }: { children: string; className?: string }) => (
  <div data-sound="none" className={cn("flex min-w-0 items-center gap-2 border-t border-line bg-card ps-5 pe-2", className)}>
    <pre aria-label="The call" tabIndex={0} className="min-w-0 flex-1 overflow-x-auto py-3 font-mono text-small whitespace-pre outline-offset-[-2px]"><code>{pieces(children)}</code></pre>
    <CopyButton value={children} label="Copy the call" size="sm" />
  </div>
);

/** Somewhere to try something, and under it what was called. */
export const Stand = ({ code, flush, heard, className, children }: { code?: string; /** What's on it goes to the edge. */ flush?: boolean; /** There's nothing to it without the sound. */ heard?: boolean; className?: string; children: ReactNode }) => (
  <div className="flex min-w-0 flex-col overflow-hidden rounded-well border border-line">
    {heard && <Silent />}
    <div data-demo className={cn("min-w-0 flex-1 text-body", !flush && "p-5 sm:p-7", className)}>{children}</div>
    {code && <Said>{code}</Said>}
  </div>
);

export const turnSoundOn = () => {
  setFeel({ sound: 0.6 });
  sound("level");
};

/** Whether it has been on in this visit. If it's off after that, somebody meant it. */
let hasBeenOn = false;
/** For what's only there to be heard: pressing it is asking for the sound. */
export const letItBeHeard = () => void (getFeel().sound || hasBeenOn || setFeel({ sound: 0.6 }));
/** An iPhone keeps the page as quiet as itself. Nothing says so, and it looks broken. */
const mutes = () => "audioSession" in navigator && matchMedia("(pointer: coarse)").matches;

/** Over what can only be heard: whether it can be. It stays where it is once it's on, or everything under it would leap, and the button is still under the finger to turn it off again. */
export function Silent() {
  const [{ sound: on }] = useFeel();
  useEffect(() => void (hasBeenOn ||= on > 0), [on]);
  return (
    <div data-sound="none" className="flex items-center justify-between gap-4 border-b border-line bg-card py-2.5 ps-5 pe-3">
      <p className="text-small text-ink-2">{on ? `The sound is on${mutes() ? ". Nothing to hear? Your phone is on silent" : ""}` : "The sound is off"}</p>
      <Button size="sm" onClick={on ? () => setFeel({ sound: 0 }) : turnSoundOn}>{on ? "Turn it off" : "Turn it on"}</Button>
    </div>
  );
}

/** To two places, and without the noughts nobody needs. */
export const short = (value: number) => String(Math.round(value * 100) / 100);

/* What the page is made of is one choice for all of it. */
const listeners = new Set<() => void>();
export const chooseKit = (kit: SoundKit) => {
  setSoundKit(kit);
  listeners.forEach((listener) => listener());
};
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useKit = () => useSyncExternalStore(listen, getSoundKit, () => "felt" as const);
export const kits = ["felt", "glass", "wood", "metal", "arcade"] as const;
