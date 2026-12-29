import { Accordion, Activity, Atlas, Avatar, AvatarGroup, Badge, BarChart, Board, BoardCard, Button, Card, Carousel, ChartHeader, CommentBox, Compare, Count, Delta, Disclosure, Distribution, EventCalendar, Facts, Flame, Heatmap, Horizon, Kbd, LineChart, LitText, Meter, Overlaps, Pagination, Person, PriceChart, RelativeTime, Sankey, Scatter, SortableList, Spans, Sparkline, Stage, Stat, StatGrid, Steps, SwipeRow, Table, Tag, TimeChart, Tree, Treemap, Web, Well, columns, useCrossfilter, useNarrowed, type Crossfilter } from "@bisel/react";
import { Archive } from "lucide-react";
import { useState } from "react";

import { archive, send } from "./handlers.js";

type Job = { id: string; piece: string; price: number };
const jobs: Job[] = [{ id: "0142", piece: "Alder dining table", price: 2480 }, { id: "0141", piece: "Oak bookcase", price: 3900 }];
const months = [{ label: "Oct", values: [7400] }, { label: "Nov", values: [9100] }, { label: "Dec", values: [8200] }];
/** How many hours each chair took. Every one of them, in any order: it does the counting. */
const hours = [6.2, 7.1, 6.8, 7.4, 9.6, 6.9, 7.2, 5.8, 7.7, 6.5, 7.0, 10.2, 7.3, 6.6, 8.1, 7.5, 6.9, 7.8, 9.9, 7.1, 6.4, 7.6, 8.4, 7.2];
const oak = [{ from: "Harbour mill", to: "The rack", value: 62 }, { from: "An old barn", to: "The rack", value: 18 }, { from: "The rack", to: "Tables", value: 48 }, { from: "The rack", to: "Shelves", value: 21 }, { from: "The rack", to: "Offcuts", value: 11 }];
/** Corner after corner: x, y, x, y. Two that touch have the same ones where they do. */
const quarters = [
  { id: "quay", name: "The quay", outline: [0, 60, 70, 50, 80, 110, 0, 120] },
  { id: "old", name: "Old town", outline: [70, 50, 150, 40, 160, 110, 80, 110] },
  { id: "hill", name: "The hill", outline: [0, 60, 10, 0, 140, 0, 150, 40, 70, 50] },
];
/** A bit for each of the woods a client has asked for: 1 is oak, 2 ash, 4 walnut. */
const asked = [1, 1, 3, 3, 3, 4, 1, 2, 3, 4, 5, 1, 3, 2, 1, 4, 3, 1, 7, 1];
const HOUR = 3_600_000;
/** Three jobs, from drawing them to handing them over. Two of them waited for the same boards. */
const course = { lane: [0, 0, 0, 1, 1, 1, 2, 2], from: [0, 6, 30, 2, 9, 30, 10, 16].map((at) => at * HOUR), to: [6, 30, 41, 9, 30, 38, 16, 27].map((at) => at * HOUR), kind: [0, 1, 2, 0, 1, 2, 0, 2] };
/** One for each day, the oldest first. */
const pellets = [
  { time: Date.UTC(2027, 1, 1), open: 41.2, high: 42.6, low: 40.8, close: 42.1, volume: 620 },
  { time: Date.UTC(2027, 1, 2), open: 42.1, high: 42.4, low: 41.3, close: 41.6, volume: 480 },
  { time: Date.UTC(2027, 1, 3), open: 41.6, high: 43.3, low: 41.5, close: 43.0, volume: 910 },
  { time: Date.UTC(2027, 1, 4), open: 43.0, high: 44.1, low: 42.7, close: 43.8, volume: 1240 },
];
/** A column for each thing that's known. Words are numbers too: the place each has in `names`. */
const work = {
  hours: Float32Array.from({ length: 900 }, (_, job) => 4 + ((job * 37) % 101) / 4),
  price: Float32Array.from({ length: 900 }, (_, job) => (4 + ((job * 37) % 101) / 4) * (60 + ((job * 13) % 50))),
  wood: { values: Uint8Array.from({ length: 900 }, (_, job) => (job * 7) % 3), names: ["Oak", "Ash", "Walnut"] },
  day: { values: Uint8Array.from({ length: 900 }, (_, job) => (job * 3) % 5), names: ["Mon", "Tue", "Wed", "Thu", "Fri"] },
};
/** Apart from the charts, so that only this is drawn again while a hand moves. */
function Left({ things }: { things: Crossfilter }) {
  const { left, count } = useNarrowed(things);
  return (
    <p className="flex h-control-sm items-center gap-2 text-body text-ink-2">
      {left} of {count} jobs, {left ? Math.round(things.average("hours")) : 0} hours each
      {left < count && <Button size="sm" variant="ghost" onClick={() => things.clear()}>Show all</Button>}
    </p>
  );
}
/** A column for each figure, in the same order. `kind` is which of the names below it is. */
const sold = {
  hours: [6, 7, 9, 8, 12, 14, 21, 26, 24, 31, 28, 19],
  price: [180, 210, 260, 220, 340, 390, 1900, 2480, 2150, 2900, 2600, 1750],
  kind: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1],
};
const spent = [
  { name: "Timber", children: [{ name: "Oak", value: 5200 }, { name: "Walnut", value: 3400 }, { name: "Ash", value: 2100 }] },
  { name: "Tools", children: [{ name: "Saws", value: 1400 }, { name: "Planes", value: 900 }] },
  { name: "Rent", value: 4800 },
];
/** How loud each machine was, every half hour of a day. A row for each, in the order of their names. */
const loudness = {
  times: { start: Date.UTC(2027, 1, 3, 8), step: 1_800_000 },
  values: [
    [61, 62, 61, 63, 62, 61, 62, 61, 62, 63, 61, 62],
    [58, 58, 59, 58, 59, 58, 66, 71, 74, 75, 74, 75],
    [70, 69, 70, 71, 70, 69, 70, 71, 70, 70, 69, 70],
  ],
};
/** What saving does, in milliseconds. */
const saving = [
  {
    name: "save", kind: "App", length: 84, children: [
      { name: "check", kind: "App", length: 6 },
      { name: "shrink", kind: "Pictures", length: 44, children: [{ name: "decode", kind: "Pictures", length: 13 }, { name: "encode", kind: "Pictures", length: 29 }] },
      { name: "upload", kind: "Network", length: 31 },
    ],
  },
];
const visitors = [12, 18, 9, 31, 44, 52, 20, 26, 14, 38, 61, 70];
const kiln = columns({ start: Date.UTC(2027, 1, 3), step: 60_000 }, [[20, 24, 31, 45, 62]]);

export const examples = {
  Card: () => <Card title="Alder dining table" description="For Pilar Soto" actions={<Badge dot tone="accent">In the shop</Badge>}>Seats eight, oiled.</Card>,
  Well: () => <Well className="grid gap-2.5 sm:grid-cols-2"><Card title="Quoted">12</Card><Card title="In the shop">4</Card></Well>,
  Facts: () => <Facts items={[{ label: "Client", value: "Pilar Soto" }, { label: "Promised for", value: "19 February" }]} />,
  Badge: () => <Badge dot tone="good">Delivered</Badge>,
  Count: () => <h2>Jobs <Count>12</Count></h2>,
  Tag: () => <Tag>Oak</Tag>,
  Stage: () => <Stage progress={0.5} label="Half-way" />,
  Avatar: () => <Avatar name="Pilar Soto" src="/people/pilar.jpg" />,
  AvatarGroup: () => <AvatarGroup label="Working on this" people={[{ name: "Pilar Soto" }, { name: "Idris Kane" }]} />,
  Person: () => <Person name="Idris Kane" role="Joiner" details="idris@example.com" />,
  Stat: () => <Stat label="Revenue" value="$48,200" note={<Delta value={0.12}>on last month</Delta>} />,
  StatGrid: () => (
    <StatGrid>
      <Stat label="Quoted in December" value="$18,420" note={<Delta value={0.124}>on November</Delta>} />
      <Stat label="Hours at the bench" value={312} note={<Delta value={-0.041}>on November</Delta>} />
      <Stat label="Late jobs" value={2} note={<Delta value={-0.5} lowerIsBetter>on November</Delta>} />
    </StatGrid>
  ),
  Delta: () => <Delta value={-0.08} lowerIsBetter>on last week</Delta>,
  Table: () => (
    <Table
      label="Jobs"
      rows={jobs}
      rowId={(job) => job.id}
      columns={[
        { id: "piece", header: "Piece", cell: (job) => job.piece, sortBy: (job) => job.piece },
        { id: "price", header: "Price", cell: (job) => `$${job.price}`, sortBy: (job) => job.price, numeric: true },
      ]}
    />
  ),
  Pagination: () => {
    const [page, setPage] = useState(1);
    return <Pagination page={page} pageSize={25} total={294} onPageChange={setPage} />;
  },
  BarChart: () => <BarChart label="Revenue by month" series={[{ name: "This year" }]} data={months} format={(value) => `$${value.toLocaleString("en-US")}`} />,
  ChartHeader: () => <ChartHeader title="Revenue" value="$24,700" note="October to December" />,
  Sparkline: () => <Sparkline label="Hours a week" values={[31, 28, 36, 40, 38, 44]} />,
  TimeChart: () => <TimeChart label="How warm the kiln was, by the minute" series={[{ name: "Kiln" }]} data={kiln} format={(value) => `${value.toFixed(0)} °C`} />,
  LineChart: () => (
    <LineChart
      label="Hours at the bench each month, beside last year’s"
      series={[{ name: "2026" }, { name: "2025", tone: "muted" }]}
      data={[{ label: "Sep", values: [268, 239] }, { label: "Oct", values: [290, 251] }, { label: "Nov", values: [312, 262] }, { label: "Dec", values: [null, 244] }]}
      format={(value) => `${value} h`}
    />
  ),
  PriceChart: () => <PriceChart label="Pellets, the tonne" bars={pellets} defaultIndicators={[{ kind: "ema", length: 3 }]} />,
  Heatmap: () => <Heatmap label="Visitors to the shop, by time of day. Saturday morning is the busiest." rows={["Morning", "Afternoon"]} columns={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]} values={visitors} />,
  Sankey: () => <Sankey label="Where this month’s oak came from, and what became of it" links={oak} format={(value) => `${Math.round(value)} boards`} />,
  Distribution: () => <Distribution label="How long a chair takes. Most are seven hours, and a few were nearer ten." values={hours} format={(value, decimals = 1) => `${value.toFixed(decimals)} h`} />,
  Scatter: () => <Scatter label="Hours each piece took and what it sold for. An hour on a table brings three times as much as one on a chair." x={sold.hours} y={sold.price} kind={sold.kind} kinds={["Chairs", "Tables"]} xAxis={{ name: "Hours" }} yAxis={{ name: "Sold for", format: (value) => `$${Math.round(value)}` }} />,
  crossfilter: () => {
    const things = useCrossfilter(work);
    return (
      <div className="grid gap-6">
        <Left things={things} />
        <Distribution label="How many hours each job took" from={things} values="hours" />
        <Distribution label="What each was sold for" from={things} values="price" />
        <Heatmap label="Hours for a job, by wood and by the day it was finished" from={things} rows="wood" columns="day" values="hours" />
      </div>
    );
  },
  Treemap: () => <Treemap label="What the workshop spent this year. Timber is more than half." name="Spent" items={spent} format={(value) => `$${value.toLocaleString("en-US")}`} />,
  Atlas: () => <Atlas label="Orders for every hundred homes, by quarter. The hill orders most." areas={quarters} values={[34, 58, 41]} per={[1200, 1900, 600]} measure="of the homes" format={(share) => `${(share * 100).toFixed(1)}%`} height={280} />,
  Web: () => (
    <Web
      label="Who the workshop buys from, and for which pieces. Both tables wait for the harbour mill."
      nodes={[{ id: "Harbour mill", kind: 1 }, { id: "Lantern Glass", kind: 1 }, { id: "Dining table", kind: 0 }, { id: "Low table", kind: 0 }, { id: "Bookcase", kind: 0 }]}
      links={[{ from: "Harbour mill", to: "Dining table", weight: 6 }, { from: "Harbour mill", to: "Low table", weight: 3 }, { from: "Lantern Glass", to: "Bookcase", weight: 2 }, { from: "Harbour mill", to: "Bookcase", weight: 4 }]}
      kinds={["Pieces", "Suppliers"]}
      defaultKept={["Dining table", "Low table"]}
      height={320}
    />
  ),
  Overlaps: () => <Overlaps label="Which woods clients ask for together. Oak and ash go together more than chance would have it." sets={["Oak", "Ash", "Walnut"]} members={asked} defaultOrder="surprise" />,
  Spans: () => <Spans label="Three jobs from drawing to finish. Two of them waited until the thirtieth hour, when the oak came." spans={course} lanes={["Dining table", "Bookcase", "Stool"]} kinds={["Drawing", "Waiting", "Making"]} orders={[{ name: "By when it began", by: [0, 2, 10] }, { name: "By how long it took", by: [41, 36, 17] }]} marks={[{ at: 30 * HOUR, name: "The oak came" }]} format={(time) => `${Math.round(time / HOUR)} h`} height={200} />,
  Horizon: () => <Horizon label="How loud each machine was today. The lathe got louder from eleven." series={["Table saw", "Lathe", "Planer"]} data={loudness} defaultOrder="odd" format={(value, decimals = 0) => `${value.toFixed(decimals)} dB`} />,
  Flame: () => <Flame label="What saving a photograph does. Shrinking it takes half of the time." calls={saving} strip={false} />,
  Meter: () => <Meter label="Oak on the rack" value={18} max={40} format={(value) => `${value} boards`} detailed />,
  Carousel: () => <Carousel label="Finished pieces" width="18rem">{jobs.map((job) => <Card key={job.id} title={job.piece}>${job.price}</Card>)}</Carousel>,
  Compare: () => <Compare className="aspect-3/2" label="Before and after oiling" before={<img src="/dry.jpg" alt="Dry" />} after={<img src="/oiled.jpg" alt="Oiled" />} />,
  Board: () => {
    const [cards, setCards] = useState([{ id: "0142", piece: "Alder dining table", column: "quoted" }]);
    return (
      <Board
        label="Jobs"
        className="h-96"
        columns={[{ id: "quoted", title: "Quoted", progress: 0.2 }, { id: "shop", title: "In the shop", progress: 0.6 }]}
        cards={cards}
        cardName={(card) => card.piece}
        renderCard={(card) => <BoardCard title={card.piece} />}
        onMove={(card, to) => setCards(cards.map((each) => (each.id === card.id ? { ...each, column: to.column } : each)))}
      />
    );
  },
  BoardCard: () => <BoardCard title="Alder dining table" subtitle="Pilar Soto" value="$2,480" />,
  SortableList: () => {
    const [items, setItems] = useState(jobs);
    return <SortableList label="What’s next" items={items} itemName={(job) => job.piece} renderItem={(job) => job.piece} onReorder={setItems} />;
  },
  SwipeRow: () => <SwipeRow name="Alder dining table" actions={[{ label: "Archive", icon: <Archive aria-hidden />, onSelect: archive, away: true }]}>Alder dining table</SwipeRow>,
  EventCalendar: () => (
    <EventCalendar
      month="2027-02-01"
      events={[
        { id: "1", date: "2027-02-03", title: "Timber arrives", detail: "Eight in the morning, by the side door" },
        { id: "2", date: "2027-02-10", end: "2027-02-16", title: "Build the table", tone: "accent" },
        { id: "3", date: "2027-02-19", title: "Deliver the table", tone: "good" },
      ]}
    />
  ),
  Activity: () => (
    <div className="grid gap-4">
      <Activity
        label="History"
        items={[
          { id: "1", person: { name: "Pilar Soto" }, action: "accepted the quote", date: "2027-02-03T10:20:00Z" },
          { id: "2", person: { name: "Idris Kane" }, date: "2027-02-04T15:05:00Z", comment: "She wants to keep the knot." },
        ]}
      />
      <CommentBox placeholder="Say something to the workshop" onSend={send} />
    </div>
  ),
  CommentBox: () => <CommentBox placeholder="Say something to the workshop" onSend={send} />,
  RelativeTime: () => <RelativeTime date="2027-02-03T10:20:00Z" />,
  Steps: () => <Steps label="The order" current={1} steps={[{ label: "Quote" }, { label: "Deposit" }, { label: "Delivery" }]} />,
  Tree: () => {
    const [file, setFile] = useState<string | null>(null);
    return <Tree label="Files" selected={file} onSelect={(node) => setFile(node.id)} nodes={[{ id: "drawings", name: "Drawings", children: [{ id: "table", name: "Table.pdf" }] }]} />;
  },
  Disclosure: () => <Disclosure title="Care instructions">Wipe it with a damp cloth.</Disclosure>,
  Accordion: () => <Accordion name="questions" items={[{ title: "How long does it take?", content: "Six weeks." }, { title: "Do you deliver?", content: "Within a day’s drive." }]} />,
  LitText: () => <LitText look="neon" className="text-[4rem] leading-none">Open late</LitText>,
  Kbd: () => <Kbd>⌘K</Kbd>,
};
