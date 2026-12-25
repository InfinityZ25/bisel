import { Facts, Meter } from "bisel";

import { CodeCard } from "../parts/code.js";
import { Plate, Section, Title } from "../parts/prose.js";
import steady from "../snippets/steady.tsx?code";

/** Kilobytes, from npm run check:size. */
const weights: [name: string, weight: number][] = [["Input", 0.7], ["Button", 2.6], ["Gauge", 5.6], ["Menu", 6.6], ["Dialog", 7.2], ["Deck", 7.8], ["Table", 7.7], ["LineChart", 9.2], ["Dock", 9.6], ["DateInput", 12.7], ["Board", 14.5], ["Treemap", 22.1], ["TimeChart", 32.7], ["PriceChart", 40.2]];
/** Milliseconds, from npm run bench: script, styles and layout. */
const drawing: [what: string, took: number][] = [["1,000 buttons", 12], ["100 segmented controls", 8], ["200 menus, closed", 6], ["100 comboboxes of ten options", 6], ["A table of 500 rows", 23], ["A board of 200 cards", 9], ["A palette of 1,500 commands", 3], ["Four charts of 365 days", 19], ["50 gauges", 13], ["A tree map of 2,000 files", 4]];
/** Milliseconds in the middle frame, from npm run bench:moves. */
const using: [what: string, took: number][] = [["Dragging a card over a board of 200", 2.8], ["Typing in a list of 2,000", 1.5], ["Choosing rows of a table of 500", 3.4], ["Folding a tree of 520", 3.7], ["Dragging a slider", 2.9], ["Going along a dock of 14", 4.5], ["Reading a line of 365 points", 1.2], ["Reading and pulling one of 100,000", 2.1], ["The same, with 10,000 prices", 3.3], ["Pointing at 72 flows", 2.5]];

const Bars = ({ label, rows, of, unit }: { label: string; rows: [string, number][]; of: number; unit: string }) => (
  <Plate>
    <ul aria-label={label} className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
      {rows.map(([name, value]) => <li key={name}><Meter label={name} value={value} max={of} format={(amount) => `${amount} ${unit}`} detailed /></li>)}
    </ul>
  </Plate>
);

export function Speed() {
  return (
    <article className="max-w-3xl">
      <Title name="Speed">What a component costs, and the few things that keep an app quick.</Title>
      <Section id="weight" title="What’s downloaded" figure={<Bars label="Kilobytes of each component" rows={weights} of={42} unit="kB" />}>
        <p>A page only downloads what it imports. Each of these is minified, gzipped and complete, without React. A second one weighs less, because they share some of what they’re made of. Half of what there is to import is under 2 kB, and the heavy ones are the charts for a lot of data. There’s nothing else to download but React.</p>
        <p>The styles are 36 kB for everything quiet and 7 more for those charts. The loud side is 35 if you take all of it, and it comes in parts: a <code>Dock</code> only needs 8.</p>
      </Section>
      <Section id="drawing" title="Drawing" figure={<Bars label="Milliseconds to draw" rows={drawing} of={25} unit="ms" />}>
        <p>From nothing to laid out, in Chromium on a laptop. What isn’t happening isn’t on the page: a closed menu has no list yet, a palette draws the commands you can see, and a figure is plain text until its digits turn.</p>
      </Section>
      <Section id="using" title="While it’s used" figure={<Bars label="Milliseconds of each frame" rows={using} of={8.3} unit="ms" />}>
        <p>Of the 8.3 milliseconds a frame has on a screen that shows 120 a second, in Chromium with the processor slowed down four times, to about an ordinary phone. This is the middle frame. One that draws something new, like the rows just chosen, takes longer, up to 40. Folding a sidebar lays the page beside it out again, at 10 a frame, and sorting 500 rows is a single one of 130. What waits, like a spinner or a skeleton, is moved by the graphics card alone, so it goes on while your app is busy.</p>
      </Section>
      <Section id="yours" title="Your part" figure={<CodeCard title="A table that only draws the row that changed" snippet={steady} />}>
        <p>Tables, boards, trees and sortable lists remember their rows. A row is drawn again when its data changes, or when what draws it does. So keep <code>columns</code>, <code>renderCard</code> and <code>renderItem</code> outside the component, or in <code>useCallback</code> when they need something from it.</p>
        <p>Changing a knob of the theme works out every colour below it again. While someone drags one, set it on the part they’re looking at, not on the whole page: in Safari that can be a quarter of a second each time. The same goes for any custom property of your own on <code>html</code>.</p>
        <p>A bar of your own that stays while the page scrolls holds one element, and that has the class <code>layered</code>. Safari draws a bar like that again in every frame, with all there is on it. On a layer of its own it’s drawn once. Without Tailwind there’s no such class, and <code>transform: translateZ(0)</code> does the same. <code>NavBar</code>, <code>MobileNav</code> and <code>ActionBar</code> do it already.</p>
      </Section>
      <Section id="measure" title="Measure it yourself" figure={<Facts items={[
        { label: "npm run bench", value: "How long each component takes to draw, draw again and go" },
        { label: "npm run bench:moves", value: "What each frame costs while it’s dragged, typed in or opened" },
        { label: "npm run bench:pages", value: "What each frame costs on the pages of this site, in Safari’s engine" },
        { label: "npm run bench:load", value: "How long the built site takes to show itself and to answer, on a slow phone" },
        { label: "npm run bench:threads", value: "Which animations the page has to move itself, and not the graphics card" },
        { label: "npm run bench:counts", value: "How many elements there are, and how often the browser had to stop and measure" },
        { label: "npm run check:size", value: "What’s downloaded" },
      ]} />}>
        <p>In the repository, after <code>npm run build</code>. For <code>bench:pages</code> and <code>bench:load</code>, after <code>npm run build:site</code>. The last three run on every change, and stop it when it costs more than before.</p>
      </Section>
    </article>
  );
}
