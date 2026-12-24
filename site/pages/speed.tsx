import { Facts, Meter } from "bisel";

import { CodeCard } from "../parts/code.js";
import { Plate, Section, Title } from "../parts/prose.js";
import steady from "../snippets/steady.tsx?code";

/** Kilobytes, from npm run check:size. */
const weights: [name: string, weight: number][] = [["Input", 0.7], ["Button", 2.6], ["Dialog", 6], ["Table", 6.4], ["Menu", 6.5], ["LineChart", 9], ["DateInput", 12.2], ["Board", 13.7]];
/** Milliseconds, from npm run bench: script, styles and layout. */
const drawing: [what: string, took: number][] = [["1,000 buttons", 11], ["100 segmented controls", 7], ["200 menus, closed", 7], ["100 comboboxes of ten options", 6], ["A table of 500 rows", 23], ["A board of 200 cards", 10], ["A palette of 1,500 commands", 3], ["Four charts of 365 days", 18]];
/** Milliseconds in each frame, from npm run bench:moves. */
const using: [what: string, took: number][] = [["Dragging a card over a board of 200", 4.8], ["Typing in a list of 2,000", 5.5], ["Choosing rows of a table of 500", 12.8], ["Folding a tree of 520", 11.2], ["Reading a line of 365 points", 4.1], ["Dragging a slider", 2.6]];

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
      <Section id="weight" title="What’s downloaded" figure={<Bars label="Kilobytes of each component" rows={weights} of={15} unit="kB" />}>
        <p>A page only downloads what it imports. Each of these is minified, gzipped and complete, without React. A second one weighs less, because they share some of what they’re made of. Half of what there is to import is under 1.2 kB, all two hundred together are 125, and the styles for everything are 31. There’s nothing else to download but React.</p>
      </Section>
      <Section id="drawing" title="Drawing" figure={<Bars label="Milliseconds to draw" rows={drawing} of={25} unit="ms" />}>
        <p>From nothing to laid out, in Chromium on a laptop. What isn’t happening isn’t on the page: a closed menu has no list yet, a palette draws the commands you can see, and a figure is plain text until its digits turn.</p>
      </Section>
      <Section id="using" title="While it’s used" figure={<Bars label="Milliseconds of each frame" rows={using} of={16.7} unit="ms" />}>
        <p>Of the 16.7 milliseconds a frame has, with the processor slowed down four times, to about an ordinary phone. What waits, like a spinner or a skeleton, is moved by the graphics card alone, so it goes on while your app is busy.</p>
      </Section>
      <Section id="yours" title="Your part" figure={<CodeCard title="A table that only draws the row that changed" snippet={steady} />}>
        <p>Tables, boards, trees and sortable lists remember their rows. A row is drawn again when its data changes, or when what draws it does. So keep <code>columns</code>, <code>renderCard</code> and <code>renderItem</code> outside the component, or in <code>useCallback</code> when they need something from it.</p>
        <p>Changing a knob of the theme works out every colour below it again. While someone drags one, set it on the part they’re looking at, not on the whole page.</p>
      </Section>
      <Section id="measure" title="Measure it yourself" figure={<Facts items={[
        { label: "npm run bench", value: "How long each component takes to draw, draw again and go" },
        { label: "npm run bench:moves", value: "What each frame costs while it’s dragged, typed in or opened" },
        { label: "npm run bench:counts", value: "How many elements there are, and how often the browser had to stop and measure" },
        { label: "npm run check:size", value: "What’s downloaded" },
      ]} />}>
        <p>In the repository, after <code>npm run build</code>. The last two run on every change, and stop it when it costs more than before.</p>
      </Section>
    </article>
  );
}
