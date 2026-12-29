import { audio, feelOf } from "@bisel/react";

/* What you hear out there: yourself. In, and out, and nothing else. */

export type Breath = { /** How loud, from 0 to 1, and how hard it's been. */ set: (much: number, hard: number, seconds: number) => void; stop: () => void };

export function createBreath(): Breath | null {
  const context = audio();
  if (!context) return null;
  const sheet = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = sheet.getChannelData(0);
  for (let at = 0; at < data.length; at += 1) data[at] = Math.random() * 2 - 1;
  const air = new AudioBufferSourceNode(context, { buffer: sheet, loop: true });
  const throat = new BiquadFilterNode(context, { type: "bandpass", frequency: 900, Q: 1.1 });
  // The inside of a helmet.
  const bowl = new BiquadFilterNode(context, { type: "lowpass", frequency: 2100, Q: 0.8 });
  const out = new GainNode(context, { gain: 0 });
  air.connect(throat).connect(bowl).connect(out).connect(context.destination);
  air.start();
  let turn = 0;
  let last = "";
  return {
    set(much, hard, seconds) {
      turn = (turn + seconds / (4.6 - hard * 2)) % 1;
      const now = turn < 0.36 ? "in" : turn < 0.44 ? "held" : turn < 0.86 ? "out" : "rest";
      if (now === last) return;
      last = now;
      const time = context.currentTime;
      const loud = feelOf("sound") * much * (0.03 + 0.035 * hard);
      out.gain.setTargetAtTime(now === "in" ? loud * 0.75 : now === "out" ? loud : 0, time, now === "in" ? 0.35 : now === "out" ? 0.18 : 0.12);
      throat.frequency.setTargetAtTime(now === "in" ? 1500 : 620, time, 0.4);
    },
    stop() {
      out.gain.setTargetAtTime(0, context.currentTime, 0.1);
      setTimeout(() => {
        air.stop();
        out.disconnect();
      }, 700);
    },
  };
}
