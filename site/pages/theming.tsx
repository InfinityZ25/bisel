import { Button, Card, Field, Input, Switch, accentFromHex, Badge, CopyButton, Slider } from "@bisel/react";
import { useState } from "react";

import { ThemePanel } from "../parts/theme-panel.js";
import { CodeCard } from "../parts/code.js";
import { CopyPrompt } from "../parts/prompt.js";
import { Plate, Section, Title } from "../parts/prose.js";
import { Link } from "../router.js";
import { changeTheme } from "../theme.js";
import island from "../snippets/island.tsx?code";
import knobs from "../snippets/knobs.css.txt?code";
import part from "../snippets/part.tsx?code";
import theme from "../snippets/theme.tsx?code";
import tokens from "../snippets/tokens.css.txt?code";

const sample = (
  <div className="grid gap-4">
    <div className="flex flex-wrap items-center gap-2.5"><Button variant="primary">Send quote</Button><Button>Save draft</Button><Badge dot tone="accent">In the shop</Badge></div>
    <Input aria-label="Client" defaultValue="Pilar Soto" />
    <Switch label="Tell the client" defaultChecked />
    <Slider aria-label="Width" defaultValue={60} />
  </div>
);

export function Theming() {
  return (
    <article className="max-w-3xl">
      <Title name="Theming" prompt={<CopyPrompt id="make/theme" about="Turn my app’s look into a Bisel theme" />}>One colour, and angles from it for the rest. How light things are is fixed, so words stay readable whatever you choose.</Title>
      <Section id="make" title="Make one" figure={<CodeCard snippet={theme} />}>
        <p>The <Link href="/themes" className="focus-ring rounded-mark font-medium text-accent-ink underline underline-offset-2">Themes page</Link> has a colour wheel, the rules designers use on it, and a button that makes one up. What comes out is a code of fifteen letters and figures, or twenty for a loud one, that holds the whole theme.</p>
        <p>The same functions are in the library, so your own users can do it too.</p>
      </Section>
      <Section id="knobs" title="The knobs" figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Plate className="grid gap-8 sm:grid-cols-2"><ThemePanel /><div className="self-center">{sample}</div></Plate><CodeCard title="Your stylesheet" snippet={knobs} /></div>}>
        <p>Change them here and this whole site follows. In your app they are CSS variables, so there is nothing to rebuild.</p>
        <Knobs />
      </Section>
      <Section id="brand" title="From a brand colour" figure={<Brand />}>
        <p><code>accentFromHex</code> takes the hue and the strength from a colour and leaves its lightness behind. Very vivid colours are calmed to what the tokens can carry.</p>
      </Section>
      <Section id="islands" title="An island of light or dark" figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><div data-demo className="grid gap-4 sm:grid-cols-2">{(["light", "dark"] as const).map((each) => <div key={each} data-appearance={each} className="min-w-0 rounded-well border border-line bg-canvas p-5 text-ink">{sample}</div>)}</div><CodeCard snippet={island} /></div>}>
        <p>Any element with <code>data-appearance</code> is one, inside a page of either.</p>
      </Section>
      <Section id="part" title="Another accent for one part" figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Plate className="flex flex-wrap justify-center gap-3">{[20, 60, 155, 290].map((hue) => <span key={hue} className="bisel-theme" style={{ "--bisel-hue": hue } as React.CSSProperties}><Button variant="primary">Hue {hue}</Button></span>)}</Plate><CodeCard snippet={part} /></div>}>
        <p>The colours are worked out where <code>bisel-theme</code> is, so the class has to sit on the element that sets the knob.</p>
      </Section>
      <Section id="tokens" title="Any other token" figure={<CodeCard title="Your stylesheet" snippet={tokens} />}>
        <p>Every value a component uses has a name that starts with <code>--bisel-</code>. If you change a colour, check its contrast: the library’s own are tested, yours aren’t.</p>
      </Section>
    </article>
  );
}

const knobList: [name: string, from: string, what: string][] = [
  ["hue", "0 to 359", "The main colour’s place on the wheel"],
  ["chroma", "0 to 0.14", "How strong the colours are"],
  ["highlight-turn", "degrees", "From the main colour to the highlight"],
  ["third-turn", "degrees", "From the main colour to the third, for charts"],
  ["paper-hue, dusk-hue", "0 to 359", "What the page is tinted with, in light and in dark"],
  ["tint", "0 to 6", "How much of it"],
  ["shade-light", "0 to 3", "How far the page is from white"],
  ["shade-dark", "0 to 2", "How far it is from black"],
  ["edge-line", "0.4 to 2", "The line round what can be pressed. Past 1 it turns to ink"],
  ["edge-light", "0 to 2", "The light along its top. Past 1 it’s polished, and mirrors a horizon"],
  ["edge-shadow", "0 to 2", "The shadow under it"],
  ["edge-width", "1px to 2px", "How wide the line is"],
  ["edge-hard", "0 or 1", "The shadow as a solid step"],
  ["sun", "−1 to 1", "Where the light stands, from the left to the right. Every shadow falls the other way"],
  ["glow", "0 to 2", "How much what’s lit shines on what’s round it"],
  ["lamps", "initial, or a filter", "What makes thin things shine: var(--bisel-bloom), or that twice"],
  ["clear", "0 to 1", "What things are made of: 0 is solid, 0.5 frosted, 1 glass"],
  ["behind", "initial, or a filter", "What’s done to what’s behind: opacity(1) for nothing but the blur, var(--bisel-lens) to bend it at the edge"],
  ["bend", "0 or 1", "1 with the lens, which takes less blur"],
  ["blur", "0 to 2", "How much of it is blurred, times each surface’s own"],
  ["scene, scene-light", "none, 0 to 1", "The light on the page itself: var(--bisel-daylight), and how much"],
  ["cast-base, cast-soft", "0 to 1", "The shadow there always is: how strong, and how soft"],
  ["cast-far, cast-blur", "pixels", "The shadows behind it: how far they fall for each step of height, and how blurred they are"],
  ["cast-near, cast-wide", "0 to 1", "How strong the near one is, and the wide one"],
  ["cast-colour", "a colour", "Which one: var(--bisel-cast-shade), -sky, -tint, -ink or -light"],
  ["cast-own, cast-rim", "0 to 1", "How much they take the colour of what casts them, and how much of it the outline takes"],
  ["lively", "0, 1 or 2", "How things move: 0 settles, 1 flows, 2 goes past and comes back"],
  ["ease-spring, ease-glide", "a curve", "How things arrive, and what may not leave its frame: var(--bisel-ease-settled), -fluid, -lively or -hair"],
  ["ease-release", "a curve", "How a press comes back"],
  ["radius-control", "a length", "The ends of buttons and fields"],
  ["round", "0 to 1.6", "The corners of cards, menus and dialogs"],
  ["size", "0.875 to 1.125", "How large controls are"],
  ["font, font-mono", "a font", "The letters"],
];

function Knobs() {
  return (
    <dl className="grid text-small sm:grid-cols-[auto_auto_minmax(0,1fr)]">
      {knobList.map(([name, from, what]) => (
        <div key={name} className="grid gap-x-6 border-b border-line py-2 last:border-0 sm:col-span-3 sm:grid-cols-subgrid">
          <dt className="font-mono text-ink">{name.split(", ").map((each) => <span key={each} className="block">--bisel-{each}</span>)}</dt>
          <dd className="text-ink-3">{from}</dd>
          <dd>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

function Brand() {
  const [hex, setHex] = useState("#0f766e");
  let accent: ReturnType<typeof accentFromHex> | null = null;
  try {
    accent = accentFromHex(hex);
  } catch {
    // Half typed.
  }
  const css = accent && `--bisel-hue: ${accent.hue};\n--bisel-chroma: ${accent.chroma};`;
  return (
    <Card>
      <div className="grid items-end gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Field label="Brand colour" error={accent ? undefined : "Write it as six digits, like #0f766e."}>
          <Input value={hex} onChange={(event) => setHex(event.target.value)} spellCheck={false} className="font-mono" suffix={<input type="color" aria-label="Pick the colour" value={accent && hex.length === 7 ? hex : "#0f766e"} onChange={(event) => setHex(event.target.value)} className="focus-ring size-6 cursor-pointer appearance-none overflow-hidden rounded-full border-0 bg-transparent p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0" />} />
        </Field>
        {accent && css && (
          <div className="flex items-center gap-3">
            <pre className="font-mono text-small text-ink-2">{css}</pre>
            <CopyButton value={css} label="Copy the two lines" />
          </div>
        )}
      </div>
      {accent && <div className="bisel-theme mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5" style={{ "--bisel-hue": accent.hue, "--bisel-chroma": accent.chroma } as React.CSSProperties}><Button variant="primary">On a button</Button><Badge tone="accent" dot>On a badge</Badge><Switch aria-label="On a switch" defaultChecked /><Button className="ms-auto" onClick={() => changeTheme({ hue: accent.hue, chroma: accent.chroma }, { melt: true })}>Use it on this site</Button></div>}
    </Card>
  );
}
