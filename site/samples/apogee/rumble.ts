import { audio, feelOf } from "@bisel/react";


/* The engines, as they sound from where you stand: a roar with a crackle on top, that goes with the air. In nothing there's only what comes through the metal. */

export type Rumble = { /** How hard they burn, how much air there is and how far away they are, each from 0 to 1. */ set: (push: number, air: number, near: number) => void; /** All at once, as when there's nothing left to make it. */ cut: () => void; stop: () => void };

/** Four seconds of it, worked out once: a walk that never goes far, and a tear in it now and then. */
function noise(context: AudioContext, kind: "roar" | "crackle") {
  const { sampleRate: rate } = context;
  const sheet = context.createBuffer(1, rate * 4, rate);
  const data = sheet.getChannelData(0);
  let [walk, tear] = [0, 0];
  for (let at = 0; at < data.length; at += 1) {
    const white = Math.random() * 2 - 1;
    if (kind === "roar") data[at] = walk = (walk + 0.045 * white) / 1.02;
    else {
      // Each is a small shock: up at once, and gone in a few thousandths.
      if (Math.random() < 26 / rate) tear = 0.4 + Math.random() * 0.6;
      tear *= 1 - 260 / rate;
      data[at] = tear * white;
    }
  }
  // The end is laid over the beginning, so it goes round without a seam.
  const seam = Math.round(rate * 0.05);
  for (let at = 0; at < seam; at += 1) data[at] = data[at] * (at / seam) + data[data.length - seam + at] * (1 - at / seam);
  return sheet;
}

export function createRumble(): Rumble | null {
  const context = audio();
  if (!context) return null;
  const out = new GainNode(context, { gain: 0 });
  const squeeze = new DynamicsCompressorNode(context, { threshold: -14, ratio: 5 });
  out.connect(squeeze).connect(context.destination);
  const deep = new BiquadFilterNode(context, { type: "lowpass", frequency: 90, Q: 0.6 });
  const torn = new BiquadFilterNode(context, { type: "bandpass", frequency: 1100, Q: 0.5 });
  const tears = new GainNode(context, { gain: 0 });
  const sources = (["roar", "crackle"] as const).map((kind) => new AudioBufferSourceNode(context, { buffer: noise(context, kind), loop: true, loopEnd: 3.95 }));
  sources[0].connect(deep).connect(out);
  sources[1].connect(torn).connect(tears).connect(out);
  sources.forEach((source) => source.start());
  return {
    set(push, air, near) {
      const now = context.currentTime;
      const reach = (param: AudioParam, value: number, slowly = 0.12) => param.setTargetAtTime(value, now, slowly);
      const heard = air * (0.25 + 0.75 * near);
      reach(out.gain, feelOf("sound") * push ** 0.7 * (0.05 + 1.5 * heard));
      reach(deep.frequency, 70 + 900 * push * heard);
      reach(tears.gain, 1.6 * push * heard * near);
      reach(torn.frequency, 500 + 1400 * near);
    },
    cut() {
      out.gain.cancelScheduledValues(context.currentTime);
      out.gain.setTargetAtTime(0, context.currentTime, 0.008);
    },
    stop() {
      out.gain.setTargetAtTime(0, context.currentTime, 0.08);
      setTimeout(() => {
        sources.forEach((source) => source.stop());
        squeeze.disconnect();
      }, 500);
    },
  };
}
