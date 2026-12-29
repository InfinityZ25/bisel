/* What is measured while something is being done to it, by moves.mjs. Sizes are in style: the stylesheet only has the classes the components use. */
import {
  Accordion, AppShell, Atlas, AutoSize, Badge, BarChart, Board, BoardCard, Button, Calendar, Carousel, Checkbox, ColorPicker, Combobox, CommandPalette, CoverFlow, DateInput, Deck, Dial, Dialog, Dock, DockTile, Flip, FloatingBar, Gauge, HoldButton, Island, IslandActivity, Level, Lever, Lightbox, LightboxPicture, LineChart, Lit, LitGroup, Menu, MenuItem, Meter, MobileNav, NavBar, NumberStepper, Overlaps, PinInput, Popover, PriceChart, Progress, RadialMenu, RadioGroup, Rail, Rating, Readout, Rearrange, Reveal, Sankey, Scene, SceneLayer, Segmented, Sidebar, SidebarGroup, SidebarLink, SlideTo, Slider, SortableList, Spans, Splitter, SplitterPane, Stat, SwipeRow, Swap, Switch, TabBar, Table, Tabs, Tilt, TiltLayer, TimeChart, Tooltip, TopBar, Tree, Treemap, Vessel, Web, WheelPicker, burst, setAppearance, shakeScreen, toast,
} from "@bisel/react";
import { useState, type ReactNode } from "react";

import { areas, cards, columns, commands, courses, few, files, flows, items, lanes, members, nodes, open, options, points, prices, readings, rows, series, shares, times, web, wood, type Case } from "./cases.js";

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
const one = (name: string, make: () => ReactNode): Case => ({ name, count: 1, make });
/** Something with a button of its own in the corner, that says how often it's been pressed. */
function Pressed({ children }: { children: (turn: number, on: boolean) => ReactNode }) {
  const [turn, setTurn] = useState(0);
  return (
    <>
      <button type="button" data-go className="raised" style={{ position: "fixed", insetBlockStart: 8, insetInlineEnd: 8, width: 64, height: 40, zIndex: 50 }} onClick={() => setTurn(turn + 1)}>Go</button>
      {children(turn, turn % 2 === 1)}
    </>
  );
}
function Opened({ children }: { children: (open: boolean, onClose: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" data-go className="raised" style={{ width: 64, height: 40 }} onClick={() => setOpen(true)}>Open</button>{children(open, () => setOpen(false))}{page}</>;
}
const places = times(4, (index) => ({ id: String(index), label: wood(index), icon: <Dot /> }));
const menus = times(3, (index) => ({ label: wood(index), content: <div style={{ width: 300 + index * 90, height: 180 + index * 40 }}>{times(6, (row) => <p key={row}>{wood(row)}</p>)}</div> }));
const Folding = () => (
  <AppShell inline className="h-full" topBar={<TopBar title="Jobs" />} sidebar={<Sidebar header="Workshop"><SidebarGroup label="Work">{places.map((place, index) => <SidebarLink key={place.id} href={`#${place.id}`} icon={place.icon} count={index} current={index === 1}>{place.label}</SidebarLink>)}</SidebarGroup></Sidebar>}>
    <Table label="Jobs" columns={columns} rows={rows.slice(0, 40)} rowId={(row) => row.id} />
    {page.slice(0, 80)}
  </AppShell>
);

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
  one("Atlas, pointing at 100", () => <Atlas label="How many in each" areas={areas} values={shares} height={600} />),
  one("Web, pulling 300 into place", () => <Web label="Who supplies whom" nodes={web.nodes} links={web.links} height={600} />),
  one("Web, pointing at 300", () => <Web label="Who supplies whom" nodes={web.nodes} links={web.links} height={600} />),
  one("Overlaps, pointing at 20,000", () => <Overlaps label="What comes together" sets={few.slice(0, 8).map(({ label }) => label)} members={members} height={500} />),
  one("Spans, reading and pulling 2,000", () => <Spans label="What each went through" spans={courses} lanes={2_000} format={String} height={600} />),
  // What comes, goes and becomes something else, in the middle of a page.
  one("Dialog, opening and closing", () => <Opened>{(open, close) => <Dialog open={open} onClose={close} title="Rename the piece">{page.slice(0, 6)}</Dialog>}</Opened>),
  one("Dialog, a sheet on a phone", () => <Opened>{(open, close) => <Dialog sheet open={open} onClose={close} title="Rename the piece">{page.slice(0, 6)}</Dialog>}</Opened>),
  one("Popover, opening and closing", () => <><Popover label="More" trigger={<Button data-go>More</Button>}>{page.slice(0, 4)}</Popover>{page}</>),
  one("DateInput, opening its month", () => <><DateInput aria-label="Day" defaultValue="2027-02-10" />{page}</>),
  one("Accordion, one after another", () => <><Accordion items={few.map((option) => ({ title: option.label, content: page.slice(0, 5) }))} />{page}</>),
  one("Reveal, in a busy page", () => <Pressed>{(_, on) => <><Reveal open={on}>{page.slice(0, 5)}</Reveal>{page}</>}</Pressed>),
  one("AutoSize and Swap, step by step", () => <Pressed>{(turn) => <><AutoSize><Swap id={turn} direction={1}>{page.slice(0, 2 + (turn % 3) * 3)}</Swap></AutoSize>{page}</>}</Pressed>),
  one("Rearrange, 60 in another order", () => <Pressed>{(turn) => <Rearrange style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>{(turn % 2 ? items.slice(0, 60).toReversed() : items.slice(0, 60)).map((item) => <div key={item.id} className="lifted" style={{ height: 48 }}>{item.name}</div>)}</Rearrange>}</Pressed>),
  one("AppShell, folding its sidebar", () => <div style={{ height: 760, display: "grid" }}><Folding /></div>),
  one("Rail, opening and closing", () => <div style={{ height: 760, display: "flex" }}><Rail label="App" opens="button" places={places} defaultValue="1" /><div>{page}</div></div>),
  one("NavBar, scrolling under it", () => <div data-scrolls style={{ height: 760, overflowY: "auto" }}><NavBar variant="floating" label="Workshop" brand="Holt" items={menus} />{page}{page}</div>),
  one("NavBar, along its menus", () => <div style={{ height: 760, overflowY: "auto" }}><NavBar label="Workshop" brand="Holt" items={menus} />{page}</div>),
  one("TabBar, a lamp", () => <><TabBar contained label="App" places={places} defaultValue="0" />{page}</>),
  one("TabBar, a drop of glass", () => <><TabBar contained variant="float" label="App" places={places} defaultValue="0" />{page}</>),
  one("TabBar, cut", () => <><TabBar contained variant="notch" label="App" places={places} defaultValue="0" />{page}</>),
  one("MobileNav, choosing", () => <Pressed>{(turn) => <><MobileNav inline label="App" items={places.map((place, index) => ({ href: "#", label: place.label, icon: place.icon, current: index === turn % 4 }))} />{page}</>}</Pressed>),
  one("FloatingBar, three shapes", () => <Pressed>{(turn) => <><div style={{ position: "relative", height: 300 }}><FloatingBar contained id={turn % 3} label="Now"><div style={{ width: 120 + (turn % 3) * 110, height: 44 + (turn % 3) * 30 }}>{wood(turn % 3)}</div></FloatingBar></div>{page}</>}</Pressed>),
  one("Ticker, 12 figures", () => <Pressed>{(turn) => <>{times(12, (index) => <Stat key={index} ticker label="Hours" value={String((index + 1) * 1237 * (turn + 1))} />)}{page}</>}</Pressed>),
  one("Progress and Meter, filling", () => <Pressed>{(turn) => <>{times(6, (index) => <div key={index}><Progress label="Done" value={(turn * 37 + index * 11) % 100} /><Meter label="Hours" value={(turn * 29 + index * 7) % 100} max={100} /></div>)}{page}</>}</Pressed>),
  one("Gauge, Level and Readout", () => <Pressed>{(turn) => <>{times(4, (index) => <div key={index} style={{ display: "inline-block", width: 260 }}><Gauge label="Heat" value={(turn * 41 + index * 13) % 100} /><Level label="Glue" value={(turn * 37 + index * 11) % 100} /><Readout look="flip">{String(1000 + ((turn * 731 + index) % 9000))}</Readout></div>)}{page}</>}</Pressed>),
  one("BarChart, other figures", () => <Pressed>{(turn) => <><BarChart label="Work" series={series} data={points.slice(turn * 12, turn * 12 + 12)} />{page}</>}</Pressed>),
  one("LineChart, other figures", () => <Pressed>{(turn) => <><LineChart label="Balance" series={series} data={points.slice(turn * 20, turn * 20 + 60)} />{page}</>}</Pressed>),
  one("Checkbox and RadioGroup", () => <>{times(6, (index) => <Checkbox key={index} label={wood(index)} />)}<RadioGroup label="Size" name="size" defaultValue="0" options={few.slice(0, 6).map(({ value, label }) => ({ value, label }))} />{page}</>),
  one("NumberStepper, counting", () => <><NumberStepper aria-label="Chairs" defaultValue={3} />{page}</>),
  one("PinInput, typing", () => <><PinInput aria-label="Code" />{page}</>),
  one("HoldButton, held", () => <><HoldButton onHold={() => {}}>Hold to send</HoldButton>{page}</>),
  one("SlideTo, dragging", () => <><SlideTo onSlide={() => {}} style={{ width: 360 }}>Slide to answer</SlideTo>{page}</>),
  one("WheelPicker, throwing", () => <><WheelPicker label="Hour" defaultValue="3" options={options.slice(0, 60)} />{page}</>),
  one("Flip, turning", () => <><Flip style={{ width: 400, height: 260 }} back={page.slice(0, 3)}><Picture index={2} /></Flip>{page}</>),
  one("Vessel, filling", () => <Pressed>{(turn) => <><Vessel label="Oil" value={(turn * 37 + 20) % 100} style={{ width: 240 }} />{page}</>}</Pressed>),
  one("Lightbox, opening and closing", () => <><Lightbox label="Work" style={{ display: "grid", gridTemplateColumns: "repeat(4, 200px)", gap: 8 }}>{times(8, (index) => <LightboxPicture key={index} name={wood(index)} ratio={4 / 3} style={{ height: 150 }}><Picture index={index} /></LightboxPicture>)}</Lightbox>{page}</>),
  one("Appearance, dark and light", () => <><button type="button" data-go className="raised" style={{ width: 64, height: 40 }} onClick={(event) => setAppearance(document.documentElement.dataset.appearance === "dark" ? "light" : "dark", event.currentTarget)}>Go</button><Table label="Jobs" columns={columns} rows={rows.slice(0, 60)} rowId={(row) => row.id} />{page}</>),
];
