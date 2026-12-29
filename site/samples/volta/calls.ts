/* Who rings, who's rung, and what they say. The line is good and the people are kind; none of them exist. */
import { sound } from "@bisel/react";
import { useSyncExternalStore } from "react";

import { player } from "./music/player.js";

export type Someone = { id: string; name: string; about: string; /** What they say, one after the other. */ lines: string[] };
export const people: Someone[] = [
  { id: "mum", name: "Mum", about: "Usually about nothing", lines: ["It’s only me.", "Are you driving? I can hear you driving.", "Well, I shan’t keep you.", "One more thing. Your uncle has bought a boat.", "Drive carefully, love."] },
  { id: "edda", name: "Edda Crane", about: "Has your ladder", lines: ["Oh good, I was about to ring you.", "I’ve still got the ladder. I know.", "Shall I bring it on Sunday? You’ll have soup?", "Settled, then. Sunday, ladder, soup."] },
  { id: "tobias", name: "Tobias Quill", about: "Works at the harbour", lines: ["Harbour, Tobias speaking.", "Ah, it’s you. The parking’s free after six.", "There’s a crane in your usual spot. It isn’t moving.", "See you in a bit."] },
  { id: "goat", name: "Wren Aldous", about: "The goats are hers", lines: ["If this is about the goats, I know.", "They’re on the road again, just past the tunnel.", "Go slowly and look confident.", "Ta. Mind Gerald."] },
];
export const someone = (id: string) => people.find((each) => each.id === id)!;

/** What the car writes for you, to whoever rings while you'd rather drive. */
export const excuse = (at: string) => `Driving. I’m there at ${at}.`;

export type Call = { who: string; stage: "ringing" | "calling" | "talking"; seconds: number; line: string } | null;
export type Kept = { who: string; what: string };
let state: { call: Call; log: Kept[] } = { call: null, log: [] };
const first = state;
let timer: ReturnType<typeof setTimeout> | undefined;
/** One call a visit comes by itself. */
let rung = false;
const listeners = new Set<() => void>();
const set = (next: Partial<typeof state>) => {
  state = { ...state, ...next };
  player.hush(state.call !== null && state.call.stage !== "ringing");
  listeners.forEach((listener) => listener());
};
export const useCalls = () => useSyncExternalStore((listener) => (listeners.add(listener), () => void listeners.delete(listener)), () => state, () => first);
const log = (who: string, what: string) => [{ who, what }, ...state.log].slice(0, 6);
const length = (seconds: number) => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`);

/** Rings three times over nine seconds, and gives up at the third. */
function ring(times: number) {
  if (!state.call || state.call.stage === "talking") return;
  if (times === 3) {
    const { who, stage } = state.call;
    return set({ call: null, log: log(who, stage === "ringing" ? "You missed this one" : "No answer") });
  }
  sound("notice", { volume: 0.7, pitch: state.call.stage === "ringing" ? 0 : -7 });
  timer = setTimeout(() => (state.call?.stage === "calling" && times === 1 ? calls.answer() : ring(times + 1)), 3200);
}
/** They speak for a while and then it's your turn, in your head. */
function talk() {
  const { call } = state;
  if (!call || call.stage !== "talking") return;
  const { lines } = someone(call.who);
  const seconds = call.seconds + 1;
  const which = Math.floor((seconds - 1) / 5);
  if (which >= lines.length) return calls.hangUp();
  set({ call: { ...call, seconds, line: lines[which] } });
  timer = setTimeout(talk, 1000);
}
export const calls = {
  comes(who: string) {
    if (rung || state.call) return;
    rung = true;
    set({ call: { who, stage: "ringing", seconds: 0, line: "" } });
    ring(0);
  },
  ring(who: string) {
    if (state.call) return;
    set({ call: { who, stage: "calling", seconds: 0, line: "" } });
    ring(0);
  },
  answer() {
    if (!state.call) return;
    clearTimeout(timer);
    sound("on");
    set({ call: { ...state.call, stage: "talking" } });
    talk();
  },
  /** Not now. They get a message instead, so nobody's left wondering. */
  decline(message: string) {
    if (!state.call) return;
    clearTimeout(timer);
    sound("off");
    set({ call: null, log: log(state.call.who, `You wrote: “${message}”`) });
  },
  hangUp() {
    if (!state.call) return;
    clearTimeout(timer);
    const { who, stage, seconds } = state.call;
    sound("off");
    set({ call: null, log: log(who, stage === "talking" ? `Talked for ${length(seconds)}` : "You hung up first") });
  },
  close() {
    clearTimeout(timer);
    if (state.call) set({ call: null });
  },
};
