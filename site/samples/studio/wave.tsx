import { useEffect, useRef } from "react";

import { still } from "./hand.js";
import { makeKit, strike, type Kit, type Sound, type VoiceName } from "./kit.js";

const BARS = 44;
/** How much of a sound is drawn. */
const SECONDS = 0.66;
const RATE = 22050;
let quiet: Kit | undefined;

/** Plays the sound to nobody, faster than it would last, and measures it. */
async function measure(name: VoiceName, sound: Sound): Promise<number[]> {
  const context = new OfflineAudioContext(1, Math.round(RATE * SECONDS), RATE);
  quiet ??= makeKit(context);
  strike({ ...quiet, context, choke: null }, context.destination, name, 0, 1, sound);
  const data = (await context.startRendering()).getChannelData(0);
  const each = Math.floor(data.length / BARS);
  const peaks = Array.from({ length: BARS }, (_, bar) => {
    let most = 0;
    for (let index = bar * each; index < (bar + 1) * each; index += 1) most = Math.max(most, Math.abs(data[index]));
    return most;
  });
  const loudest = Math.max(...peaks) || 1;
  return peaks.map((peak) => (peak / loudest) ** 0.7);
}

/** The shape of a sound, drawn from the sound itself. Turn a dial and it changes with it. */
export function Wave({ name, sound: { tune, decay, tone }, className }: { name: VoiceName; sound: Sound; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let current = true;
    const quick = still();
    void measure(name, { tune, decay, tone }).then((peaks) => {
      const element = root.current;
      if (!current || !element) return;
      element.toggleAttribute("data-instant", quick);
      peaks.forEach((peak, bar) => (element.children[bar] as HTMLElement).style.setProperty("--peak", Math.max(0.05, peak).toFixed(3)));
    });
    return () => {
      current = false;
    };
  }, [name, tune, decay, tone]);
  return <div ref={root} aria-hidden data-wave={name} className={className ? `sixteen-wave ${className}` : "sixteen-wave"}>{Array.from({ length: BARS }, (_, bar) => <span key={bar} />)}</div>;
}
