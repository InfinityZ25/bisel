import { Card, FeelSettings, arm, burst, celebrate, collect, deny, drawSound, getFeel, glowScreen, hum, jolt, land, launch, moment, refuse, ripple, setFeel, setSoundKit, shake, shakeScreen, shine, sound, thump, touch } from "@bisel/react";
import { useEffect } from "react";

import { CodeCard } from "../parts/code.js";
import { Bench } from "../parts/feel/bench.js";
import { Controls } from "../parts/feel/controls.js";
import { Knocks } from "../parts/feel/knocks.js";
import { Lights, Limiter } from "../parts/feel/lights.js";
import { Composer, Moments } from "../parts/feel/moments.js";
import { Hums, Pads } from "../parts/feel/pads.js";
import { Keys, Steel } from "../parts/feel/sparks.js";
import { Taps } from "../parts/feel/taps.js";
import { CopyPrompt } from "../parts/prompt.js";
import { Section, Title } from "../parts/prose.js";
import feel from "../snippets/feel.tsx?code";

/** All of it, for whoever would rather type: feel.burst(). */
const byHand = { arm, burst, celebrate, collect, deny, drawSound, getFeel, glowScreen, hum, jolt, land, launch, moment, refuse, ripple, setFeel, setSoundKit, shake, shakeScreen, shine, sound, thump, touch };

export function Feel() {
  useEffect(() => void Object.assign(window, { feel: byHand }), []);
  return (
    <article className="max-w-5xl">
      <Title name="Feel">What it sounds like when something happens, how it moves and what it throws. One call each, made on the spot, with nothing to download.</Title>
      <section aria-label="A drop hammer"><Bench /></section>
      <Section id="sound" title="Sound" prompt={<CopyPrompt quiet id="effects/sound" about="Sound" />} figure={<Pads />}>
        <p>Twenty-five names, and five things for them to be made of. Each is worked out the first time it’s needed, from what is hit and how, and comes out a little different every time, as it does by hand. Slide over the board and it runs. With <code>from</code>, an element or a place, it’s heard from there.</p>
      </Section>
      <Section id="held" title="Sound that’s held" prompt={<CopyPrompt quiet id="effects/held" about="Sound that’s held" />} figure={<Hums />}>
        <p>For what goes on while someone holds it: a charge building up, an engine that follows a speed. Lift one, and let go. From the keyboard it stays up until you press Escape.</p>
      </Section>
      <Section id="shake" title="Shake" prompt={<CopyPrompt quiet id="effects/shake" about="Shake" />} figure={<Knocks />}>
        <p>A blow adds to what’s left of the last one, and it all wears off. How far something moves is the square of that, so a tap is hardly there and three in a row are a lot. When the whole screen shakes, what’s fixed to it stays where it belongs, no edge shows and nothing scrolls.</p>
      </Section>
      <Section id="touch" title="Touch" prompt={<CopyPrompt quiet id="effects/touch" about="Touch" />} figure={<Taps />}>
        <p>What a phone does in the hand. On Android its motor plays the whole pattern. An iPhone has no call for it, so Bisel uses the one thing that ticks there, a switch under the finger: one tick as a press is let go, for any button that calls <code>touch</code>. With <code>haptics</code> on a <code>Soundscape</code>, every control does it.</p>
      </Section>
      <Section id="light" title="Light" prompt={<CopyPrompt quiet id="effects/light" about="Light" />} figure={<Lights />}>
        <p>As if something bright stood just outside the screen, on the side you say. Round one element it follows its outline, whatever that is, and falls on its neighbours too. Hold it for a state, like an alarm, and it stays until you call what it gave you back.</p>
      </Section>
      <Section id="flash" title="It can’t flash" figure={<Limiter />}>
        <p>Flashing can bring on a seizure, so no app gets to do it, whatever it asks for. The screen goes up at most once a second, and never to a pure red. Ten small things that light up at once count as one large one.</p>
      </Section>
      <Section id="sparks" title="Sparks" prompt={<CopyPrompt quiet id="effects/sparks" about="Sparks" />} figure={<Steel />}>
        <p>Six kinds, on one canvas that’s only there while something flies. Pick one and drag it over the steel.</p>
      </Section>
      <Section id="ripple" title="A ring that lights what it passes" prompt={<CopyPrompt quiet id="effects/ripple" about="A ring that lights what it passes" />} figure={<Keys />}>
        <p>It leaves from where it happened, and every edge it goes by catches the light for a moment. Press a key here, or type on your own.</p>
      </Section>
      <Section id="moments" title="Moments" prompt={<CopyPrompt quiet id="effects/moments" about="Moments" />} figure={<Moments />}>
        <p>Whole answers, for what comes up in every app. The sound, the shake, the light and the sparks are chosen together, and each is a function of its own, so you only download the ones you call.</p>
      </Section>
      <Section id="own" title="One of your own" prompt={<CopyPrompt quiet id="effects/own" about="One of your own" />} figure={<Composer />}>
        <p>Say what it’s made of once, and call it wherever it happens. Everything on this page is in the console too: try <code>feel.launch()</code>.</p>
      </Section>
      <Section id="soundscape" title="Every control at once" prompt={<CopyPrompt quiet id="effects/soundscape" about="Every control at once" />} figure={<Controls />}>
        <p>Put <code>Soundscape</code> in the page and every button, switch, slider, tab, menu, dialog and toast has its sound, without any of them knowing. It’s in this one: with the sound on, try them. Anything can choose another with <code>data-sound="coin"</code>, or keep quiet with <code>data-sound="none"</code>.</p>
      </Section>
      <Section id="settings" title="Theirs to turn down" prompt={<CopyPrompt quiet id="effects/settings" about="Theirs to turn down" />} figure={
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.15fr]">
          <Card><FeelSettings /></Card>
          <CodeCard title="Everything it takes" snippet={feel} />
        </div>
      }>
        <p>Sound is off until somebody turns it on, and the rest is as strong as they say. <code>FeelSettings</code> is the panel for that, and <code>SoundToggle</code> the small button. What they choose is kept, and every call obeys it. Someone whose device asks for less movement gets none of the shaking or the flying, and still the light and the sound.</p>
      </Section>
      <Section id="rules" title="The rules">
        <ul className="grid list-disc gap-2 ps-5">
          <li>One answer to one thing. If the sound says it, the light doesn’t have to.</li>
          <li>As strong as it matters. A save gets a tap and a sale gets confetti. What happens every minute gets the least.</li>
          <li>From where it happened. Sound, light and sparks all take the same element.</li>
          <li>Never the only way to know. Say it in words too, for whoever has it turned off, can’t see it or can’t hear it.</li>
          <li>At once, and only when it’s true. A press is answered as it’s pressed. Good and bad wait until you know, and then come all together.</li>
        </ul>
      </Section>
    </article>
  );
}
