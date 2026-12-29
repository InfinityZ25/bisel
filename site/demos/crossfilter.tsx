import { Button, Card, Distribution, Heatmap, Horizon, IconButton, Scatter, Segmented, Tag, useCrossfilter, useNarrowed, useStandouts, type Crossfilter } from "@bisel/react";
import { Maximize, Minimize, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";

import { allJourneys, kilometres, minutes, percent, questions, saying, type Journeys } from "./data/journeys.js";

const FIGURES = [["Journeys", (value: number) => value.toLocaleString("en"), "in a year", "of"], ["Late by", minutes, "on average", "usually"], ["Within 5 min", percent, "of them", "usually"]] as const;
/** The figures over everything, and the ones they're usually like. */
function Figures({ things }: { things: Crossfilter }) {
  const { left, count } = useNarrowed(things);
  const measure = () => [left, things.average("late"), things.share("late", { from: -Infinity, to: 5 }) * 100];
  const [usual] = useState(measure);
  const now = measure();
  return (
    <div className="grid max-w-xl grid-cols-[auto_auto_auto] justify-between gap-x-1.5 text-caption whitespace-nowrap text-ink-3 tabular-nums [grid-area:figures] @min-[17rem]:grid-cols-3">
      {FIGURES.map(([name, say, all, some], index) => (
        <div key={name}>
          <p>{name}</p>
          <p className="text-body font-semibold text-ink @min-[17rem]:text-heading">{left || !index ? say(now[index]) : "–"}</p>
          <p>{left === count ? all : `${some} ${say(usual[index]).replace(" min", "")}`}</p>
        </div>
      ))}
    </div>
  );
}

/** On one line however much there is: a chart that moves under the hand that's drawing on it is lost. */
const LINE = "-mx-5 flex min-h-control-sm items-center gap-1.5 overflow-x-auto px-5 whitespace-nowrap [scrollbar-width:none] *:shrink-0";
/** Where to look for what there's more of than usual. Hours, weekdays and dates that follow each other are one thing. */
const LOOK_IN = ["line", { column: "hour", ordered: true }, { column: "weekday", ordered: true }, "from", "to", { column: "departed", step: 86_400_000 }];

/** Questions to begin with, what's filtered now, and the question asked back: what there's more of than usual among them, each a filter to add. The filters are compared without what's drawn round, which is a list as long as the table; and what doesn't change while a hand draws isn't made again. */
function Asked({ things }: { things: Crossfilter }) {
  const { filters } = useNarrowed(things);
  const found = useStandouts(things, LOOK_IN);
  const now = JSON.stringify([...filters], (key, value) => (key === "these" ? 0 : value));
  const on = questions.findIndex(([, asked]) => now === JSON.stringify(Object.entries(asked)));
  const ask = (index: number) => {
    things.clear();
    if (index !== on) for (const [column, filter] of Object.entries(questions[index][1])) things.filter(column, filter);
  };
  return (
    <>
      <div className={`${LINE} -my-2 py-2 [grid-area:asked]`}>
        {useMemo(() => questions.map(([words], index) => <Button key={words} size="sm" aria-pressed={index === on} variant={index === on ? "primary" : "secondary"} onClick={() => ask(index)}>{words}</Button>), [on, things])}
      </div>
      <div className="min-w-0 text-small text-ink-2 tabular-nums [grid-area:filtered]">
        <div className={LINE}>
          {!filters.size && <p className="shrink! leading-4 whitespace-normal">Drag across any of the six. The other five answer.</p>}
          {[...filters].reverse().map(([column, filter]) => <Tag key={column} color="blue" onRemove={() => things.filter(column, null)}>{saying(column, filter)}</Tag>)}
          {filters.size > 1 && <Button size="sm" variant="ghost" onClick={things.clear}>Lift all</Button>}
        </div>
        <div className={LINE}>
          {found && (found.length ? "More than usual:" : "Lines, hours and stations are as usual among them.")}
          {found?.slice(0, 3).map(({ column, filter, times }) => <Button key={column} size="sm" variant="ghost" icon={<Plus />} onClick={() => things.filter(column, filter)}>{saying(column, filter)} {times.toFixed(1)}×</Button>)}
        </div>
      </div>
    </>
  );
}

/** How late is the darkest: eight minutes, or half as much again as the average of what's left once the hand lets go. */
const USUAL = 8;

/** What the colours of all of them say, and the sizes. The mark goes along with whatever is under the hand. */
function Key({ things, darkest, onDarkest, mark }: { things: Crossfilter; darkest: number; onDarkest: (minutes: number) => void; mark: RefObject<HTMLSpanElement | null> }) {
  const { left, held } = useNarrowed(things);
  const [scale, setScale] = useState("same");
  const next = scale === "same" || !left ? USUAL : Math.max(1, Math.round(things.average("late") * 1.5));
  useEffect(() => void (held || onDarkest(next)), [held, next, onDarkest]);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-caption whitespace-nowrap text-ink-2 tabular-nums [grid-area:key]">
      <p className="flex max-w-full items-center gap-2">
        0
        <span aria-hidden className="relative h-2.5 w-28 rounded-mark bg-linear-to-r/oklab from-(--bisel-ramp-1) via-(--bisel-ramp-4) to-(--bisel-ramp-7) forced-color-adjust-none">
          <span ref={mark} hidden className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-ink ring-2 ring-surface" />
        </span>
        {darkest} min late or more
      </p>
      <p className="flex items-center gap-1">
        {["size-1", "size-2", "size-3 me-1"].map((size) => <span key={size} aria-hidden className={`${size} rounded-[1px] bg-ink-3 forced-color-adjust-none`} />)}
        more journeys
      </p>
      {useMemo(() => <Segmented size="sm" label="Colours" value={scale} onValueChange={setScale} options={[{ value: "same", label: "Same scale" }, { value: "fit", label: "Fit what’s picked" }]} />, [scale])}
    </div>
  );
}

const Part = ({ area, title, children }: { area: string; title: string; children: ReactNode }) => (
  <section className="flex min-h-0 min-w-0 flex-col" style={{ gridArea: area }}>
    <h3 className="mb-1.5 text-small font-semibold">{title}</h3>
    <div className="min-h-0 flex-1">{children}</div>
  </section>
);

/** A quarter of a million train journeys, and six charts that are each a filter for the other five. Drag across the worst week, or the evening peak, or everything over half an hour late, and look at where, when and on which line it was. Take a stretch by its middle and move it along the year. */
export function Railway() {
  const [table, setTable] = useState<Journeys | null>(null);
  const [large, setLarge] = useState(false);
  const [darkest, setDarkest] = useState(USUAL);
  const [all, mark] = [useRef<HTMLDivElement>(null), useRef<HTMLSpanElement>(null)];
  const things = useCrossfilter(table);
  useEffect(() => {
    void allJourneys().then(setTable);
    const change = () => setLarge(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  const point = (late: number | null) => {
    mark.current!.hidden = late === null;
    mark.current!.style.left = `${Math.min(1, Math.max(0, (late ?? 0) / darkest)) * 100}%`;
  };
  const shared = { from: things, height: "fill", controls: false } as const;
  const coloured = { ...shared, values: "late", format: minutes, onPoint: point };
  return (
    <div ref={all} className="@container w-full overflow-auto bg-canvas text-ink">
      <Card className={large ? "min-h-full rounded-none @min-[70rem]:h-dvh @min-[70rem]:min-h-160" : undefined}>
        <div className="flex h-full flex-col gap-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-3 [grid-template-areas:'figures_large'_'asked_asked'_'filtered_filtered'_'key_key'] @min-[36rem]:gap-x-8 @min-[70rem]:grid-cols-[minmax(0,1fr)_auto_auto] @min-[70rem]:[grid-template-areas:'figures_asked_large'_'filtered_key_key']">
            {things ? <><Figures things={things} /><Asked things={things} /><Key things={things} darkest={darkest} onDarkest={setDarkest} mark={mark} /></> : <p className="h-17 text-body text-ink-2 [grid-area:figures]">250,000 journeys are being made up.</p>}
            <IconButton className="hidden [grid-area:large] @min-[36rem]:inline-flex" label={large ? "Leave full screen" : "Full screen"} onClick={() => void (large ? document.exitFullscreen() : all.current?.requestFullscreen?.())}>{large ? <Minimize /> : <Maximize />}</IconButton>
          </div>
          <div className={`grid grid-cols-1 grid-rows-[26rem_15rem_15rem_25rem_21rem_15rem] gap-x-6 gap-y-5 [grid-template-areas:'year'_'week'_'late'_'map'_'dots'_'far'] @min-[36rem]:grid-cols-3 @min-[36rem]:grid-rows-[14.5rem_11.5rem_8.75rem_9.75rem] @min-[36rem]:[grid-template-areas:'year_year_year'_'map_map_dots'_'map_map_late'_'week_week_far'] @min-[70rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,4fr)_minmax(0,3fr)] @min-[70rem]:grid-rows-2 @min-[70rem]:[grid-template-areas:'year_year_map_dots'_'week_far_map_late'] ${large ? "min-h-0 flex-1" : "@min-[70rem]:h-150"}`}>
            <Part area="year" title="Minutes late, line by line through the year">
              <Horizon label="How late the trains of eleven lines were on each day of a year." {...coloured} series="line" times="departed" base={0} fold={darkest / 2} />
            </Part>
            <Part area="week" title="By weekday and hour">
              <Heatmap label="Minutes late by weekday and hour of departure." {...coloured} rows="weekday" columns="hour" columnsName="Hour" domain={[0, darkest]} legend={false} />
            </Part>
            <Part area="late" title="How late">
              <Distribution label="How many minutes late the trains were." {...shared} values="late" width={1} format={(value, decimals = 0) => minutes(value, decimals)} />
            </Part>
            <Part area="map" title="From where to where">
              <Heatmap label="Minutes late from each station to each other." {...coloured} rows="from" columns="to" rowsName="From" columnsName="To" domain={[0, darkest]} legend={false} />
            </Part>
            <Part area="dots" title="Full trains and late ones">
              <Scatter label="How full each train was and how late." {...shared} x="full" y="late" xAxis={{ name: "Seats taken", format: percent }} yAxis={{ name: "Minutes late", format: (value) => value.toFixed(0) }} edges={false} labels={0} defaultTool="box" />
            </Part>
            <Part area="far" title="How far they went">
              <Distribution label="How many kilometres the journeys were." {...shared} values="far" width={2} format={kilometres} />
            </Part>
          </div>
        </div>
      </Card>
    </div>
  );
}
