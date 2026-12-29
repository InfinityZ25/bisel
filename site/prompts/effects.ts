/* The prompts for the calls, which have no page of their own to be copied from. What each takes is read from the source. */
export type Effect = { id: string; page: "/docs/feel" | "/docs/light"; goal: string; code: string; intro?: string; calls: string[]; /** Types to write out, when their names are half of it. */ types?: string[]; matters?: string[]; wrong: string[]; check: string[] };

const never = "Making it the only answer. Say it in words or with the state as well: sound may be off, and whoever asked for less motion gets none.";

export const effects: Effect[] = [
  {
    id: "sound",
    page: "/docs/feel",
    goal: "Give what happens here a sound, for whoever turns the sound on.",
    code: `import { Button, SoundToggle, sound } from "@bisel/react";

export function Send() {
  return (
    <div className="flex items-center gap-2">
      <SoundToggle />
      <Button variant="primary" onClick={(event) => sound("whoosh", { from: event.currentTarget })}>Send</Button>
    </div>
  );
}`,
    calls: ["sound"],
    types: ["SoundName"],
    matters: ["Every control at once, without calling anything: put `<Soundscape />` in the page once."],
    wrong: ["Turning it on for people. It starts off, and it’s theirs: give them a `SoundToggle`.", never],
    check: ["With the sound off, nothing is missing."],
  },
  {
    id: "held",
    page: "/docs/feel",
    goal: "Give this a sound that lasts for as long as it’s held.",
    code: `import { Button, hum, type Hum } from "@bisel/react";
import { useEffect, useRef } from "react";

export function Pedal() {
  const running = useRef<Hum | null>(null);
  const stop = () => {
    running.current?.stop();
    running.current = null;
  };
  // Also when it leaves the page with a finger still on it.
  useEffect(() => stop, []);
  return <Button onPointerDown={() => (running.current ??= hum("engine"))} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}>Hold</Button>;
}`,
    calls: ["hum"],
    wrong: ["Not stopping it when the pointer is taken away or the page changes.", never],
    check: ["It stops however it’s let go: a finger lifted, dragged off, or the page left."],
  },
  {
    id: "shake",
    page: "/docs/feel",
    goal: "Let this feel hit when something heavy happens to it.",
    code: `import { Button, Card, shake } from "@bisel/react";
import { useRef } from "react";

export function Hit() {
  const card = useRef<HTMLElement>(null);
  return <Card ref={card} title="The anvil" actions={<Button onClick={() => shake(card.current, { strength: 0.4 })}>Drop it</Button>}>Forty kilos, from a metre up.</Card>;
}`,
    calls: ["shake", "shakeScreen", "thump", "jolt", "refuse"],
    wrong: ["`shakeScreen` for everyday things. A few times in a visit, for what lands, breaks or lifts off.", never],
    check: ["It starts on the frame in which it happens, and ends exactly where it was."],
  },
  {
    id: "light",
    page: "/docs/feel",
    goal: "Let light come up round this when it’s saved, and at the edges of the screen when it matters more.",
    code: `import { Button, Card, glowScreen, shine, toast } from "@bisel/react";
import { useRef } from "react";

export function Save({ onSave }: { onSave: () => Promise<boolean> }) {
  const card = useRef<HTMLElement>(null);
  const save = async () => {
    if (await onSave()) return shine(card.current, { tone: "good" });
    glowScreen({ tone: "bad", from: "bottom" });
    toast.bad("It couldn’t be saved. Try again in a minute.");
  };
  return <Card ref={card} title="Tonight’s set" actions={<Button variant="primary" onClick={save}>Save</Button>}>Nine songs, forty minutes.</Card>;
}`,
    calls: ["shine", "glowScreen"],
    wrong: ["Lighting a `<div>` round it. The light follows the corners of the element it’s given: hand it the card itself.", "Holding the light on for a state and never calling what `glowScreen` gave back, which puts it out.", never],
    check: ["One light for one thing: if the sound says it, this doesn’t have to."],
  },
  {
    id: "sparks",
    page: "/docs/feel",
    goal: "Let something fly off this when it happens.",
    code: `import { Button, burst } from "@bisel/react";

export const Win = () => (
  <Button variant="primary" onClick={(event) => burst(event.currentTarget, { kind: "confetti", power: 0.7 })}>Finish</Button>
);`,
    calls: ["burst"],
    types: ["Spot"],
    wrong: ["Confetti for every save. Once for something won, finished or paid off.", never],
    check: ["What it says in words is on the page too."],
  },
  {
    id: "touch",
    page: "/docs/feel",
    goal: "Let the hand feel this when it’s pressed, on a phone.",
    code: `import { Button, touch } from "@bisel/react";

export const Buy = ({ onBuy }: { onBuy: () => void }) => (
  <Button variant="primary" onClick={() => { touch("good"); onBuy(); }}>Buy it</Button>
);`,
    calls: ["touch", "canTouch"],
    types: ["TouchName"],
    wrong: ["Calling it after an `await`. An iPhone only ticks for the finger that’s pressing.", "A tick for every frame or every pixel. Once for each thing that happens.", never],
    check: ["On a phone it’s felt as the button is let go.", "On a computer nothing is missing."],
  },
  {
    id: "ripple",
    page: "/docs/feel",
    goal: "Let a ring run out from what was pressed, and light the edges it passes.",
    code: `import { Button, ripple } from "@bisel/react";

const pads = ["Kick", "Snare", "Hat", "Clap"];

export const Pads = () => (
  <div className="grid w-fit grid-cols-2 gap-3">
    {pads.map((pad) => <Button key={pad} size="lg" onClick={(event) => ripple(event.currentTarget, { tone: "accent" })}>{pad}</Button>)}
  </div>
);`,
    calls: ["ripple"],
    types: ["Spot"],
    wrong: ["A ring for every button on a page. It’s for one surface with many things on it, like keys or pads.", never],
    check: ["Pressing quickly doesn’t slow it down."],
  },
  {
    id: "moments",
    page: "/docs/feel",
    goal: "Answer what happens here with sound, shake and light that belong together.",
    code: `import { Button, Card, celebrate, deny, toast } from "@bisel/react";
import { useRef } from "react";

export function Pay({ pay }: { pay: () => Promise<boolean> }) {
  const card = useRef<HTMLElement>(null);
  const press = async () => {
    const paid = await pay();
    (paid ? celebrate : deny)(card.current);
    toast(paid ? "Paid. The tickets are yours." : "The card was declined. Try another.", { tone: paid ? "good" : "bad" });
  };
  return <Card ref={card} title="Two for Saturday" actions={<Button variant="primary" onClick={press}>Pay $48</Button>}>Row F, by the aisle.</Card>;
}`,
    calls: ["celebrate", "collect", "land", "launch", "arm", "deny"],
    types: ["Spot"],
    wrong: ["`celebrate` more than now and then. It’s for finished, won or paid off.", "Not calling what `arm` gives back.", never],
    check: ["With the sound off and less motion asked for, it still says what happened."],
  },
  {
    id: "own",
    page: "/docs/feel",
    goal: "Make an answer of this app’s own, and call it wherever that happens.",
    code: `import { Button, moment } from "@bisel/react";

/** Something was put on the shelf. */
export const shelved = moment({ sound: ["drop", ["good", { delay: 90, pitch: 3 }]], shake: 0.25, glow: "accent" });

export const Shelve = () => <Button onClick={(event) => shelved(event.currentTarget)}>Put it on the shelf</Button>;`,
    calls: ["moment"],
    types: ["SoundName"],
    wrong: ["Everything at once and at full strength. One or two of the five, as strong as it matters.", never],
    check: ["It’s made once, outside the component, and called with the element it happened to."],
  },
  {
    id: "soundscape",
    page: "/docs/feel",
    goal: "Give every control in this app its sound, without touching any of them.",
    code: `import { SoundToggle, Soundscape } from "@bisel/react";

export function Sounds() {
  return (
    <>
      <Soundscape kit="wood" />
      <SoundToggle />
    </>
  );
}`,
    calls: ["setSoundKit"],
    matters: ["`data-sound=\"coin\"` on any element chooses another sound for it, and `data-sound=\"none\"` keeps it quiet."],
    wrong: ["Mounting it twice, or in each page. Once, near the root.", "Calling `sound` in controls that have one already from it."],
    check: ["Buttons, switches, sliders, tabs, menus and dialogs are heard, and only after someone has turned the sound on."],
  },
  {
    id: "settings",
    page: "/docs/feel",
    goal: "Let people decide how much this app shakes, glows and sounds.",
    code: `import { Button, FeelSettings, Popover, SoundToggle } from "@bisel/react";

export function Feel() {
  return (
    <div className="flex items-center gap-2">
      <SoundToggle />
      <Popover label="Sound and movement" trigger={<Button>Sound and movement</Button>}><FeelSettings /></Popover>
    </div>
  );
}`,
    calls: ["setFeel", "useFeel"],
    wrong: ["Sliders of your own for it. `FeelSettings` keeps what’s chosen, and every call obeys it.", "`setFeel({ sound: 1 })` when the app starts."],
    check: ["What’s chosen is still there after a reload."],
  },
  {
    id: "lamp",
    page: "/docs/light",
    goal: "Let something of my own answer to where the light is, as the cards do.",
    code: `import { underLamp } from "@bisel/react";
import { useEffect, useRef } from "react";

export function Stud() {
  const stud = useRef<HTMLSpanElement>(null);
  useEffect(() => underLamp(stud.current!, (light) => {
    stud.current!.style.opacity = String(0.3 + 0.7 * light.near);
  }), []);
  return <span ref={stud} className="size-3 rounded-full bg-ink-3" />;
}`,
    calls: ["underLamp", "moveLamp"],
    wrong: ["Setting React state in it. It’s called on every frame while the light moves: write to the element’s style.", "A pointer listener for each element. There’s one for the page already.", "Changing anything but `transform` and `opacity`."],
    check: ["From the keyboard the light is where the focus is, and it does the same.", "When nothing moves, nothing runs."],
  },
];
