/* What is measured while something is being done to it, by moves.mjs. Sizes are in style: the stylesheet only has the classes the components use. */
import { Badge, Board, BoardCard, Button, Calendar, Carousel, ColorPicker, Combobox, CommandPalette, CoverFlow, Deck, Dial, Dock, DockTile, Island, IslandActivity, Lever, LineChart, Lit, LitGroup, Menu, MenuItem, PriceChart, RadialMenu, Rating, Sankey, Scene, SceneLayer, Segmented, Slider, SortableList, Splitter, SplitterPane, SwipeRow, Switch, Table, Tabs, Tilt, TiltLayer, TimeChart, Tooltip, Tree, Treemap, burst, shakeScreen, toast } from "bisel";
import { useState } from "react";

import { cards, columns, commands, few, files, flows, items, lanes, nodes, open, options, points, prices, readings, rows, series, times, wood, type Case } from "./cases.js";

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
const colour = (index: number) => `oklch(0.72 0.11 ${(index * 37) % 360})`;
const Picture = ({ index }: { index: number }) => <div style={{ width: "100%", height: "100%", background: `linear-gradient(${colour(index)}, ${colour(index + 3)})` }} />;
const covers = times(24, (index) => ({ id: String(index), name: wood(index), index }));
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
  one("Dock, gliding along 14", () => <><Dock contained label="Tools" items={times(14, (index) => ({ value: String(index), label: wood(index), icon: <DockTile style={{ background: colour(index) }}><Dot /></DockTile> }))} style={{ position: "absolute", insetInline: 0, bottom: 20, marginInline: "auto" }} />{page}</>),
  one("Tilt, over 4 with layers", () => <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 24, padding: 40 }}>{times(4, (index) => <Tilt key={index} foil="holo" film picture={<Picture index={index} />} style={{ height: 380 }}><TiltLayer depth={24}><p className="text-title font-semibold">{wood(index)}</p></TiltLayer></Tilt>)}</div>),
  one("LitGroup, over 12 cards", () => <LitGroup style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, padding: 24 }}>{times(12, (index) => <Lit key={index} height={2} style={{ height: 220 }}><p className="p-4">{wood(index)}</p></Lit>)}</LitGroup>),
  one("Deck, throwing 6", () => <Deck label="Pieces" items={covers} itemName={(each) => each.name} ways={{ left: { label: "Leave" }, right: { label: "Keep" } }} style={{ width: 300, margin: "40px auto" }} renderItem={(each) => <Picture index={each.index} />} />),
  one("CoverFlow, throwing it along", () => <CoverFlow label="Records" items={covers} itemName={(each) => each.name} renderItem={(each) => <Picture index={each.index} />} />),
  one("Island, opening and closing", () => <><Island contained label="Now" style={{ position: "absolute", top: 20, insetInline: 0 }}><IslandActivity id="glue" label="Glue drying" icon={<Dot />} compact="24:12" expanded={<div style={{ height: 160 }}><p>Glue drying</p><Badge>Bench 3</Badge></div>} /></Island>{page}</>),
  one("Lever, dragging", () => <><Lever aria-label="Power" detents={[{ value: 100, label: "Full" }, { value: 40, label: "Cruise" }, { value: 0, label: "Idle" }]} defaultValue={40} />{page}</>),
  one("RadialMenu, aiming", () => <RadialMenu label="Bench" items={times(8, (index) => ({ label: wood(index), icon: <Dot />, onSelect: () => {} }))}><div className="raised" style={{ height: 760 }}>{page}</div></RadialMenu>),
  one("Scene, looking round 8 layers", () => <Scene aria-label="Hills" style={{ height: 600 }}>{times(8, (index) => <SceneLayer key={index} depth={1 - index / 7}><div style={{ position: "absolute", inset: `${index * 9}% 0 0`, borderRadius: "40% 60% 0 0", background: colour(index) }} /></SceneLayer>)}</Scene>),
  one("burst and shakeScreen, 6 times", () => <><Button onClick={(event) => { burst(event.currentTarget); shakeScreen(); }}>Sold</Button>{page}</>),
  one("TimeChart, reading and pulling 100,000", () => <TimeChart label="Two lines" series={series} data={readings} height={400} />),
  one("PriceChart, reading and pulling 10,000", () => <PriceChart label="Oak" bars={prices} height={600} />),
  one("Sankey, pointing at 72 bands", () => <Sankey label="Where timber goes" links={flows} height={600} />),
  one("Treemap, pointing at 2,000", () => <Treemap label="What fills the disk" items={files} />),
];
