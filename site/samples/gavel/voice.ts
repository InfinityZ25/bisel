/* What there is to hear of the auctioneer, and of a room that's waiting for him. */
import { feelOf, hum, type Hum, sound } from "@bisel/react";


/** One knock of the tongue a word, quicker and higher the more there is at stake. */
export function createVoice() {
  let waiting: ReturnType<typeof setTimeout>[] = [];
  let low: Hum | null = null;
  const quiet = () => {
    waiting.forEach(clearTimeout);
    waiting = [];
  };
  return {
    say(text: string, weight: number) {
      quiet();
      if (!feelOf("sound")) return;
      const words = text.split(/\s+/).slice(0, 14);
      const apart = [128, 104, 150, 210][weight];
      words.forEach((word, index) => {
        const last = /[?!.]$/.test(word);
        const pitch = -4 + weight * 1.5 + ((word.length * 7 + index * 5) % 5) + (word.endsWith("?") ? 5 : word.endsWith(".") ? -3 : 0);
        waiting.push(setTimeout(() => sound("tap", { kit: "felt", pitch, volume: 0.3 + weight * 0.12 + (last ? 0.08 : 0), from: 0.3 }), index * apart));
      });
    },
    /** The room holds its breath: 0 is none of it. */
    hold(much: number) {
      if (!much) {
        low?.stop();
        low = null;
        return;
      }
      low ??= hum("drone");
      low.set(much);
    },
    stop() {
      quiet();
      low?.stop();
      low = null;
    },
  };
}
