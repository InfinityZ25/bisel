/* What is measured while something is being done to it, by moves.mjs. Sizes are in style: the stylesheet only has the classes the components use. */
import { Badge, Board, BoardCard, Button, Calendar, Carousel, ColorPicker, Combobox, CommandPalette, Dial, LineChart, Menu, MenuItem, Rating, Segmented, Slider, SortableList, Splitter, SplitterPane, SwipeRow, Switch, Table, Tabs, Tooltip, Tree, toast } from "bisel";
import { useState } from "react";

import { cards, columns, commands, few, items, lanes, nodes, open, options, points, rows, series, times, wood, type Case } from "./cases.js";

const Dot = () => <svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="6" /></svg>;
/** Something for the page around it to have to lay out. */
const page = times(300, (index) => <p key={index}>{wood(index)} is planed, <Badge>{index}</Badge> glued and left to dry.</p>);

function MovingBoard({ ordered = false }: { ordered?: boolean }) {
  const [now, setNow] = useState(cards);
  return (
    <div style={{ height: 760 }}>
      <Board className="h-full" label="Jobs" ordered={ordered} columns={lanes} cards={now} cardName={(card) => card.title} renderCard={(card) => <BoardCard title={card.title} subtitle="Bench 3" meta={<Badge dot tone="good">On time</Badge>} value="£1,240" />} onMove={(card, to) => setNow((all) => [...all.filter((each) => each.id !== card.id), { ...card, column: to.column }])} />
    </div>
  );
}
function MovingList() {
  const [now, setNow] = useState(items);
  return <SortableList label="Order" items={now} itemName={(item) => item.name} renderItem={(item) => <span>{item.name} <Badge>New</Badge></span>} onReorder={setNow} />;
}
function PickingTable() {
  const [chosen, setChosen] = useState<string[]>([]);
  return <Table label="Jobs" columns={columns} rows={rows} rowId={(row) => row.id} selected={chosen} onSelectedChange={setChosen} rowLabel={(row) => row.piece} />;
}
const one = (name: string, make: () => React.ReactNode): Case => ({ name, count: 1, make });

export const moves: Case[] = [
  one("Board, dragging over 200 cards", () => <MovingBoard />),
  one("Board, dragging into order", () => <MovingBoard ordered />),
  one("SortableList, dragging in 200 rows", () => <MovingList />),
  one("Table, choosing rows of 500", () => <PickingTable />),
  one("Table, sorting 500 rows", () => <PickingTable />),
  one("Tree, folding in 520 nodes", () => <Tree label="Files" nodes={nodes} defaultExpanded={open} />),
  one("Combobox, typing in 2,000", () => <Combobox options={options} aria-label="Timber" />),
  one("CommandPalette, typing in 1,500", () => <CommandPalette open onOpenChange={() => {}} commands={commands} />),
  one("CommandPalette, arrows", () => <CommandPalette open onOpenChange={() => {}} commands={commands} />),
  one("Slider, dragging", () => <><Slider aria-label="Angle" defaultValue={20} />{page}</>),
  one("Dial, dragging", () => <><Dial aria-label="Volume" defaultValue={20} />{page}</>),
  one("Splitter, dragging a busy page", () => <Splitter style={{ height: 720 }}><SplitterPane>{page}</SplitterPane><SplitterPane>{page}</SplitterPane></Splitter>),
  one("LineChart, reading 365 points", () => <LineChart label="Balance" series={series} data={points} />),
  one("ColorPicker, dragging", () => <ColorPicker aria-label="Colour" defaultValue="#2277aa" />),
  one("Rating, hovering", () => <Rating label="How was it?" defaultValue={3} />),
  one("Segmented, choosing", () => <><Segmented label="Size" defaultValue="a" options={few.slice(0, 4).map(({ value, label }) => ({ value, label }))} />{page}</>),
  one("Tabs, choosing", () => <Tabs label="Parts" items={few.slice(0, 4).map((option) => ({ value: option.value, label: option.label, content: page.slice(0, 60) }))} />),
  one("Calendar, turning the page", () => <Calendar />),
  one("Carousel, dragging", () => <Carousel label="Pieces">{few.map((option) => <div key={option.value} className="raised" style={{ height: 320 }}>{option.label}</div>)}</Carousel>),
  one("SwipeRow, swiping", () => times(20, (index) => <SwipeRow key={index} name={wood(index)} actions={[{ label: "Archive", icon: <Dot />, onSelect: () => {} }]}><div className="p-4">{wood(index)}</div></SwipeRow>)),
  one("Tooltips, along a row", () => <div className="flex gap-1" style={{ paddingTop: 80 }}>{times(20, (index) => <Tooltip key={index} content={wood(index)}><button type="button" className="raised" style={{ width: 40, height: 40 }}>{index}</button></Tooltip>)}</div>),
  one("Menu, opening and closing", () => <><Menu label="Actions" align="start">{times(12, (index) => <MenuItem key={index}>{wood(index)}</MenuItem>)}</Menu>{page}</>),
  one("Switch, 40 presses", () => <><Switch label="Light" />{page}</>),
  one("Toasts, one after another", () => <><Button onClick={() => toast("Saved")}>Save</Button>{page}</>),
];
