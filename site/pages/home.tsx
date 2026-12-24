import { Button, ButtonLink, ToggleButton } from "bisel";
import { useState, type CSSProperties, type ReactNode } from "react";
import { places } from "virtual:docs-index";

import { CodeCard } from "../parts/code.js";
import { later } from "../parts/later.js";
import { Link } from "../router.js";
import first from "../snippets/first.tsx?code";
import install from "../snippets/install.sh?code";

// The bench is the library itself, running a small workshop.
const Jobs = later(() => import("../demos/board.js").then((part) => part.Jobs));
const Figures = later(() => import("../parts/bench/figures.js").then((part) => part.Figures));
const Hours = later(() => import("../parts/bench/hours.js").then((part) => part.Hours));
const JobsByDay = later(() => import("../parts/bench/jobs.js").then((part) => part.JobsByDay));
const Papers = later(() => import("../parts/bench/papers.js").then((part) => part.Papers));
const Hands = later(() => import("../parts/hands.js").then((part) => part.Hands));
const Turned = later(() => import("../parts/turned.js").then((part) => part.Turned));
const SampleRow = later(() => import("../parts/sample-row.js").then((part) => part.SampleRow));
const Rules = later(() => import("../parts/rules.js").then((part) => part.Rules));

const layers = [
  ["face", "Face", "var(--bisel-control)", "The material."],
  ["shade", "Shade", "var(--bisel-bevel-shade)", "Slightly darker towards the bottom."],
  ["light", "Light", "var(--bisel-bevel-light)", "One bright pixel along the top."],
  ["rim", "Rim", "var(--bisel-bevel-inner)", "A fainter line just inside the edge."],
  ["cut", "Cut", "var(--bisel-bevel-ring)", "The dark hairline around it."],
  ["drop", "Shadow", "light-dark(rgb(27 26 24 / 0.13), rgb(0 0 0 / 0.4))", "What it casts on the page."],
] as const;

export function Home() {
  return (
    <>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <section className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:py-20">
          <div>
            <h1 className="max-w-md text-[2.75rem] leading-[1.04] font-semibold tracking-[-0.035em] text-balance text-ink sm:text-[3.5rem]">React components with an edge</h1>
            <p className="mt-5 max-w-lg text-[1.0625rem] leading-relaxed text-pretty text-ink-2">Bisel is Spanish for bevel, the small cut along an edge that catches the light. Every control here has one, so what can be pressed looks like it.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink size="lg" variant="primary" href="/components">See the components</ButtonLink>
              <ButtonLink size="lg" href="/docs/start">Get started</ButtonLink>
            </div>
          </div>
          <Specimen />
        </section>
      </div>

      <section aria-labelledby="bench" className="mx-auto max-w-7xl px-4 sm:px-6">
        <Heading id="bench" title="All of it works">Everything below is the library itself, running a small joinery workshop. Drag a job, sort the table, send the form empty.</Heading>
        <div data-demo="board" className="mt-6"><Jobs /></div>
        <div data-demo="bench" className="well mt-5 grid grid-cols-[minmax(0,1fr)] gap-2.5 p-[calc(0.625rem-1px)] lg:grid-cols-12">
          <Figures />
          <Hours />
          <JobsByDay />
          <Papers />
        </div>
      </section>

      <section aria-labelledby="hands" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <Heading id="hands" title="Made to be handled">Turn it, throw it, pull it past its end. What you hold stays under your hand, and carries on at the speed you let it go.</Heading>
        <Hands />
      </section>

      <section aria-labelledby="themes" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <Heading id="themes" title="Pick one colour, and the rest follows">Drag it round the wheel. The other two keep their angles, the paper keeps its shade, and every word stays readable. <Link href="/themes" className="focus-ring rounded-mark font-medium text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current">Make a whole theme</Link>.</Heading>
        <Turned />
      </section>

      <section aria-labelledby="samples" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <Heading id="samples" title="Seven small sites">Finished things made only of Bisel, each with its own colour and shape. <Link href="/samples" className="focus-ring rounded-mark font-medium text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current">See them side by side</Link>.</Heading>
        <SampleRow />
      </section>

      <section aria-labelledby="rules" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <Heading id="rules" title="One style, written down">Four of the rules every component follows. <Link href="/docs/style" className="focus-ring rounded-mark font-medium text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current">Read them all</Link>.</Heading>
        <Rules />
      </section>

      <section aria-labelledby="index" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <Heading id="index" title={`${places.flatMap(({ entries }) => entries).length} pages, every one live`}>Each has examples you can use, the code beside them, the keys it answers to and its props.</Heading>
        <div className="mt-7 columns-2 gap-x-6 sm:columns-3 lg:columns-5">
          {places.map(({ group, entries }) => (
            <div key={group} className="mb-9 break-inside-avoid">
              <h3 className="text-small font-medium text-ink-3">{group}</h3>
              <ul className="mt-2 space-y-1.5">
                {entries.map((entry) => <li key={entry.slug}><Link href={`/components/${entry.slug}`} className="focus-ring rounded-mark text-title font-medium text-ink decoration-line-strong underline-offset-4 hover:underline">{entry.name}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="install" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Heading id="install" title="No dependencies, no runtime theme">React 19 and one stylesheet. Dialogs, menus and tooltips are the browser’s own, so focus, Escape and stacking come from the platform. It works with Tailwind CSS and without it.</Heading>
          <div className="grid gap-3"><CodeCard title="Terminal" snippet={install} /><CodeCard title="app.tsx" snippet={first} /></div>
        </div>
      </section>
    </>
  );
}

function Specimen() {
  const [off, setOff] = useState<string[]>([]);
  const [last, setLast] = useState<string>();
  const [presses, setPresses] = useState(0);
  const style = Object.fromEntries(layers.filter(([key]) => !off.includes(key)).map(([key, , value]) => [`--${key}`, value])) as CSSProperties;
  const shown = layers.find(([key]) => key === last);
  return (
    <div className="well relative grid min-w-0 justify-items-center gap-8 px-4 pt-12 pb-5 sm:pt-20">
      <button type="button" style={style} onClick={() => setPresses(presses + 1)} className="specimen focus-ring max-w-full cursor-pointer select-none">Press me</button>
      <div className="grid justify-items-center gap-3">
        <p aria-live="polite" className="min-h-5 text-center text-small text-ink-3">
          {shown ? <><span className="font-medium text-ink-2">{off.includes(shown[0]) ? `Without the ${shown[1].toLowerCase()}` : shown[1]}</span>. {shown[3]}</> : presses > 2 ? "Satisfying, isn’t it?" : "A button at five times its size. Take a layer away to see what it does."}
        </p>
        <div role="group" aria-label="Layers of the button" className="flex flex-wrap justify-center gap-1.5">
          {layers.map(([key, name]) => (
            <ToggleButton
              key={key}
              size="sm"
              pressed={!off.includes(key)}
              onPressedChange={(on) => {
                setOff(on ? off.filter((each) => each !== key) : [...off, key]);
                setLast(key);
              }}
            >
              {name}
            </ToggleButton>
          ))}
          {off.length > 0 && <Button size="sm" variant="ghost" onClick={() => { setOff([]); setLast(undefined); }}>Put it back</Button>}
        </div>
      </div>
    </div>
  );
}

function Heading({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h2 id={id} className="text-[1.75rem] leading-tight font-semibold tracking-[-0.025em] text-balance text-ink sm:text-[2rem]">{title}</h2>
      <p className="mt-2 text-[1.0625rem] leading-relaxed text-pretty text-ink-2">{children}</p>
    </div>
  );
}

