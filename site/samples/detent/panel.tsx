/* Beside the bench: what the machine is, what it's doing, and everything there is to do to it. */
import { Button, Disclosure, Segmented, Slider, Switch } from "@bisel/react";
import { useId, type ReactNode, type Ref } from "react";

import { about } from "./about.js";
import type { Path } from "./ball/machine.js";
import type { Name } from "./machine.js";

/** Everything somebody has set, whichever machine it's for: they're as they were left. */
export type Settings = {
  held: boolean;
  /** Along the slider, from 0 to 100. */
  slowed: number;
  wound: number;
  motor: boolean;
  apart: number;
  path: Path;
  steepest: number;
};
export const first: Settings = { held: false, slowed: 70, wound: 100, motor: true, apart: 0, path: "eight", steepest: 14 };

/** From as fast as a real one to sixty times slower. Each step along is as much slower again. */
export const slowerOf = (along: number) => 60 ** (along / 100);
const slowerIn = (along: number) => (along === 0 ? "As it really goes" : `${slowerOf(along) < 10 ? slowerOf(along).toFixed(1) : Math.round(slowerOf(along))} times`);

function Knob({ name, value, children }: { name: string; value: string; children: (label: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <p className="mb-1 flex items-baseline justify-between gap-3 text-small"><span id={id} className="font-medium text-ink-2">{name}</span><span aria-hidden className="text-ink-3 tabular-nums">{value}</span></p>
      {children(id)}
    </div>
  );
}
function Dial({ name, value, format, ...props }: { name: string; value: number; format: (value: number) => string; min?: number; max?: number; onValueChange: (value: number) => void }) {
  return <Knob name={name} value={format(value)}>{(label) => <Slider aria-labelledby={label} value={value} format={format} {...props} />}</Knob>;
}

export type PanelProps = {
  name: Name;
  settings: Settings;
  onSettings: (change: Partial<Settings>) => void;
  onKnock: () => void;
  part: string | null;
  onPart: (part: string | null) => void;
  /** Where the figures are written, a picture at a time. */
  figures: Ref<HTMLDListElement>;
};

export function Panel({ name, settings, onSettings, onKnock, part, onPart, figures }: PanelProps) {
  const { title, lead, figures: read, parts } = about[name];
  const percent = (value: number) => `${value} %`;
  return (
    <section aria-label={title} className="detent-panel">
      <div className="detent-doing">
        <div>
          <h1 className="text-display font-semibold text-balance text-ink">{title}</h1>
          <p className="mt-1.5 text-body text-pretty text-ink-2">{lead}</p>
        </div>
        <dl ref={figures} className="detent-figures well">
          {read.map(([key, label]) => <div key={key}><dt>{label}</dt><dd data-figure={key}>–</dd></div>)}
        </dl>
        {name === "watch" && (
          <>
            <Button variant="primary" onClick={() => onSettings({ held: !settings.held })}>{settings.held ? "Let it go" : "Hold it"}</Button>
            <Dial name="Slowed down" value={settings.slowed} format={slowerIn} onValueChange={(slowed) => onSettings({ slowed })} />
            <Dial name="Mainspring" value={settings.wound} format={(value) => (value === 0 ? "Run down" : value === 100 ? "Fully wound" : percent(value))} onValueChange={(wound) => onSettings({ wound })} />
          </>
        )}
        {name === "gear" && (
          <>
            <Button variant="primary" onClick={() => onSettings({ apart: settings.apart > 50 ? 0 : 100 })}>{settings.apart > 50 ? "Put it back" : "Take it apart"}</Button>
            <Switch end label="Motor" checked={settings.motor} disabled={settings.apart > 0} onCheckedChange={(motor) => onSettings({ motor })} />
            <Dial name="Pulled apart" value={settings.apart} format={(value) => (value === 0 ? "Together" : value === 100 ? "All the way" : percent(value))} onValueChange={(apart) => onSettings({ apart })} />
          </>
        )}
        {name === "ball" && (
          <>
            <Button variant="primary" onClick={onKnock}>Knock the ball</Button>
            <Knob name="It follows" value="">{(label) => <Segmented full aria-labelledby={label} value={settings.path} onValueChange={(path) => onSettings({ path })} options={[{ value: "hand", label: "My hand" }, { value: "circle", label: "A circle" }, { value: "eight", label: "An eight" }]} />}</Knob>
            <Dial name="As steep as" min={3} max={14} value={settings.steepest} format={(value) => `${value}°`} onValueChange={(steepest) => onSettings({ steepest })} />
          </>
        )}
      </div>
      <div className="detent-closer">
        <h2 className="text-small font-medium text-ink-3">Look closer</h2>
        <div className="mt-1 -ms-0.5">
          {parts.map((each) => (
            <Disclosure key={`${name}/${each.id}`} name="detent-part" title={each.name} open={part === each.id} onToggle={({ currentTarget }) => (currentTarget.open ? part !== each.id && onPart(each.id) : part === each.id && onPart(null))} className="border-line py-0.5 not-last:border-b">
              <p className="text-pretty">{each.about}</p>
            </Disclosure>
          ))}
        </div>
      </div>
    </section>
  );
}
