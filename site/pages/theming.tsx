import { Button, Card, Field, Input, Switch, accentFromHex, Badge, CopyButton, Slider } from "bisel";
import { useState } from "react";

import { ThemePanel } from "../app.js";
import { CodeCard } from "../parts/code.js";
import { Plate, Section, Title } from "../parts/prose.js";
import { setTheme } from "../theme.js";
import island from "../snippets/island.tsx?code";
import knobs from "../snippets/knobs.css.txt?code";
import part from "../snippets/part.tsx?code";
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
      <Title name="Theming">Two numbers make the accent and one makes the shape. The lightness is fixed, so white on the accent passes 4.5:1 whatever hue you choose.</Title>
      <Section id="knobs" title="The knobs" figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Plate className="grid gap-8 sm:grid-cols-2 sm:p-6"><ThemePanel /><div className="self-center">{sample}</div></Plate><CodeCard title="Your stylesheet" snippet={knobs} /></div>}>
        <p>Change them here and this whole site follows. In your app they are CSS variables, so there is nothing to rebuild.</p>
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
      {accent && <div className="bisel-theme mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5" style={{ "--bisel-hue": accent.hue, "--bisel-chroma": accent.chroma } as React.CSSProperties}><Button variant="primary">On a button</Button><Badge tone="accent" dot>On a badge</Badge><Switch aria-label="On a switch" defaultChecked /><Button className="ms-auto" onClick={() => setTheme({ hue: accent.hue, chroma: accent.chroma })}>Use it on this site</Button></div>}
    </Card>
  );
}
