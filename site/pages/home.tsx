import { AvatarGroup, Badge, Button, ButtonLink, Calendar, Card, Carousel, Checkbox, Delta, IconButton, Menu, MenuItem, MenuSeparator, Progress, Segmented, Stat, StatGrid, Switch, ToggleButton, cn, randomTheme, toast } from "bisel";
import { Copy, MoreHorizontal, Pencil, Shuffle, Trash2 } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";

import { ThemePanel } from "../app.js";
import { catalog, entries } from "../catalog.js";
import { Feed } from "../demos/activity.js";
import { Jobs } from "../demos/board.js";
import { Compared } from "../demos/chart.js";
import { Checked } from "../demos/form.js";
import { Records } from "../demos/table.js";
import { Corners, Depths, Presses, Types } from "../parts/figures.js";
import { CodeCard } from "../parts/code.js";
import { Hands } from "../parts/hands.js";
import { SampleCard } from "../parts/sample-card.js";
import { HarmonyTiles } from "../parts/harmony.js";
import { ThemePreview, useOuting } from "../parts/theme-preview.js";
import { Wheel, hueName } from "../parts/wheel.js";
import { Link } from "../router.js";
import { samples } from "../samples.js";
import install from "../snippets/install.sh?code";
import first from "../snippets/first.tsx?code";
import { changeTheme, useTheme } from "../theme.js";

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
          <StatGrid className="lg:col-span-12">
            <Stat label="Quoted in December" value="$18,420" note={<Delta value={0.124}>on November</Delta>} />
            <Stat label="Hours at the bench" value={312} note={<Delta value={-0.041}>on November</Delta>} />
            <Stat label="Late jobs" value={2} note={<Delta value={-0.5} lowerIsBetter>on November</Delta>} />
          </StatGrid>
          <div className="flex lg:col-span-8"><Compared /></div>
          <Cell className="p-5 lg:col-span-4"><h3 className="mb-4 text-title font-semibold text-ink">Make it yours</h3><ThemePanel /></Cell>
          <div className="flex lg:col-span-8"><Records /></div>
          <Cell className="grid grid-cols-[minmax(0,1fr)] justify-items-center content-center p-4 lg:col-span-4"><Day /></Cell>
          <Cell className="p-5 lg:col-span-4"><Checked /></Cell>
          <Cell className="p-5 lg:col-span-4"><Feed /></Cell>
          <Cell className="p-5 lg:col-span-4"><Controls /></Cell>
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
        <Carousel label="Samples" width="min(88%, 34rem)" className="mt-6">
          {samples.map((sample) => <SampleCard key={sample.slug} level="h3" sample={sample} />)}
        </Carousel>
      </section>

      <section aria-labelledby="rules" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <Heading id="rules" title="One style, written down">Four of the rules every component follows. <Link href="/docs/style" className="focus-ring rounded-mark font-medium text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current">Read them all</Link>.</Heading>
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
          <Rule figure={<Depths />} title="Depth says what a thing does">Raised things are pressed. Flat, outlined things are typed in. Wells hold cards, and floating things leave when you’re done with them.</Rule>
          <Rule figure={<Corners />} title="Corners share a centre">An outer corner is the inner one plus the space between them, so the gap stays even all the way round.</Rule>
          <Rule figure={<Types />} title="Seven sizes of type">The whole library is set in these seven. Numbers that line up in columns keep one width.</Rule>
          <Rule figure={<Presses />} title="Motion answers, then gets out of the way">A press takes 150 milliseconds and leaving is quicker than arriving. From the keyboard nothing moves: it’s just there.</Rule>
        </div>
      </section>

      <section aria-labelledby="index" className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <Heading id="index" title={`${entries.length} pages, every one live`}>Each has examples you can use, the code beside them, the keys it answers to and its props.</Heading>
        <div className="mt-7 columns-2 gap-x-6 sm:columns-3 lg:columns-5">
          {catalog.map(({ group, entries }) => (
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
          <Heading id="install" title="Two dependencies, no runtime theme">React 19 and one stylesheet. Dialogs, menus and tooltips are the browser’s own, so focus, Escape and stacking come from the platform. It works with Tailwind CSS and without it.</Heading>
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

function Turned() {
  const theme = useTheme();
  const outing = useOuting();
  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
      <Card className="md:max-lg:col-span-2">
        <Wheel theme={theme} onChange={(change, step) => changeTheme(change, { step })} className="mx-auto w-full max-w-72 lg:max-w-80" />
        <p className="mt-4 text-center text-body font-medium text-ink">{hueName(theme.hue)[0].toUpperCase() + hueName(theme.hue).slice(1)}, with {hueName(theme.hue + theme.highlight)} and {hueName(theme.hue + theme.third)}</p>
        <HarmonyTiles theme={theme} className="mx-auto mt-5 w-full max-w-md" />
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button icon={<Shuffle aria-hidden />} onClick={() => changeTheme(randomTheme(), { melt: true })}>Shuffle</Button>
          <ButtonLink variant="ghost" href="/themes">All the settings</ButtonLink>
        </div>
      </Card>
      <ThemePreview mode="light" outing={outing} />
      <ThemePreview mode="dark" outing={outing} />
    </div>
  );
}

function Day() {
  const [day, setDay] = useState("2027-02-19");
  return <Calendar value={day} onSelect={setDay} isDisabled={(date) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())} />;
}

function Controls() {
  const [finish, setFinish] = useState("oil");
  const [coats, setCoats] = useState(1);
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="text-title font-semibold text-ink">Finishing</h3><p className="text-small text-ink-3">Alder dining table</p></div>
        <Menu label="Job actions" trigger={<IconButton label="Job actions" size="sm"><MoreHorizontal aria-hidden /></IconButton>}>
          <MenuItem icon={<Pencil aria-hidden />} onSelect={() => toast("Rename it from here")}>Rename</MenuItem>
          <MenuItem icon={<Copy aria-hidden />} onSelect={() => toast.good("Duplicated")}>Duplicate</MenuItem>
          <MenuSeparator />
          <MenuItem tone="bad" icon={<Trash2 aria-hidden />} onSelect={() => toast("Job deleted", { action: { label: "Undo", onSelect: () => toast.good("It’s back") } })}>Delete</MenuItem>
        </Menu>
      </div>
      <Segmented full label="Finish" value={finish} onValueChange={setFinish} options={[{ value: "oil", label: "Oil" }, { value: "wax", label: "Wax" }, { value: "lacquer", label: "Lacquer" }]} />
      <div className="grid gap-2">
        <Checkbox defaultChecked label="Sanded to 180" />
        <Checkbox label="First coat" checked={coats > 0} onCheckedChange={(on) => setCoats(on ? 1 : 0)} />
        <Checkbox label="Second coat" checked={coats > 1} onCheckedChange={(on) => setCoats(on ? 2 : 1)} />
      </div>
      <Progress detailed label="Finished" value={((coats + 1) / 3) * 100} tone={coats > 1 ? "good" : "accent"} />
      <Switch end defaultChecked label="Tell Pilar when it’s ready" />
      <div className="mt-auto flex items-center justify-between gap-3"><AvatarGroup people={[{ name: "Maren Holt" }, { name: "Idris Kane" }, { name: "Noémie Laurent" }]} /><Badge dot tone={coats > 1 ? "good" : "accent"}>{coats > 1 ? "Ready" : "In the shop"}</Badge></div>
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

const Cell = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn("min-w-0 rounded-card lifted", className)}>{children}</div>;

function Rule({ figure, title, children }: { figure: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="[&>div]:p-0">
      <div className="grid h-64 place-items-center overflow-hidden border-b border-line bg-canvas p-5">{figure}</div>
      <div className="p-5"><h3 className="text-title font-semibold text-ink">{title}</h3><p className="mt-1 text-body text-pretty text-ink-2">{children}</p></div>
    </Card>
  );
}
