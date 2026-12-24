/* What is measured: many of each component, as a busy page would have them. */
import {
  Accordion, Avatar, Badge, BarChart, Board, BoardCard, Button, Calendar, Card, Carousel, Checkbox, ColorPicker, Combobox, CommandPalette, DateInput, Dial, Dialog, Disclosure, EventCalendar, Field, IconButton, Input, Lightbox, LightboxPicture, LineChart, Menu, MenuItem, Meter, NumberStepper, PinInput, Popover, Progress, Rating, Segmented, Select, Slider, SortableList, Splitter, SplitterPane, Stat, SwipeRow, Switch, Table, Tabs, TagPicker, Ticker, Tooltip, Tree, WheelPicker, cn,
} from "bisel";
import type { ReactNode } from "react";

export type Case = { name: string; count: number; /** One of them, or all at once when count is 1. The tick changes when only its parent does. */ make: (index: number, tick: number) => ReactNode };

export const times = <T,>(count: number, make: (index: number) => T) => Array.from({ length: count }, (_, index) => make(index));
const Dot = () => <svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="6" /></svg>;
const words = ["Alder", "Oak", "Walnut", "Ash", "Cherry", "Maple", "Birch", "Elm"];
export const wood = (index: number) => `${words[index % 8]} ${index}`;

export const options = times(2000, (index) => ({ value: `${index}`, label: wood(index), detail: `Bench ${index % 9}` }));
export const few = options.slice(0, 12);
export const rows = times(500, (index) => ({ id: `${index}`, piece: wood(index), client: `Client ${index % 40}`, hours: (index * 37) % 90, price: (index * 911) % 5000 }));
export const columns = [
  { id: "piece", header: "Piece", cell: (row: (typeof rows)[number]) => row.piece, sortBy: (row: (typeof rows)[number]) => row.piece },
  { id: "client", header: "Client", cell: (row: (typeof rows)[number]) => row.client, sortBy: (row: (typeof rows)[number]) => row.client },
  { id: "status", header: "Status", cell: (row: (typeof rows)[number]) => <Badge dot tone={row.hours > 45 ? "warn" : "good"}>{row.hours > 45 ? "Late" : "On time"}</Badge> },
  { id: "hours", header: "Hours", cell: (row: (typeof rows)[number]) => row.hours, sortBy: (row: (typeof rows)[number]) => row.hours, numeric: true },
  { id: "price", header: "Price", cell: (row: (typeof rows)[number]) => row.price, sortBy: (row: (typeof rows)[number]) => row.price, numeric: true },
];
export const lanes = ["a", "b", "c", "d", "e"].map((id) => ({ id, title: id.toUpperCase() }));
export const cards = times(200, (index) => ({ id: `${index}`, column: lanes[index % 5].id, title: wood(index) }));
export const items = times(200, (index) => ({ id: `${index}`, name: wood(index) }));
export const nodes = times(40, (index) => ({ id: `f${index}`, name: `Folder ${index}`, children: times(12, (each) => ({ id: `f${index}-${each}`, name: `${wood(each)}.pdf` })) }));
export const open = nodes.map((node) => node.id);
export const points = times(365, (index) => ({ label: `Day ${index}`, values: [1000 + Math.round(Math.sin(index / 9) * 400 + index), 900 + Math.round(Math.cos(index / 7) * 300)] }));
export const series = [{ name: "Now" }, { name: "Before" }];
const events = times(60, (index) => ({ id: `${index}`, date: `2027-02-${String((index % 27) + 1).padStart(2, "0")}`, title: wood(index) }));
export const commands = times(1500, (index) => ({ id: `${index}`, label: wood(index), group: `Group ${index % 6}` }));
const never = () => {};

export const cases: Case[] = [
  { name: "plain button", count: 1000, make: (index) => <button type="button" className="press focus-ring raised">{index}</button> },
  { name: "cn", count: 1000, make: (index) => <i className={cn("px-2 py-1 text-body", index % 2 && "px-3", "text-ink")} /> },
  { name: "Button", count: 1000, make: (index) => <Button>{index}</Button> },
  { name: "IconButton", count: 500, make: (index) => <IconButton label={`Do ${index}`}><Dot /></IconButton> },
  { name: "Tooltip", count: 500, make: (index) => <Tooltip content="More"><button type="button">{index}</button></Tooltip> },
  { name: "Badge", count: 1000, make: (index) => <Badge dot>{index}</Badge> },
  { name: "Avatar", count: 500, make: (index) => <Avatar name={wood(index)} /> },
  { name: "Card", count: 500, make: (index) => <Card>{index}</Card> },
  { name: "Stat", count: 200, make: (index) => <Stat label="Hours" value={index} /> },
  { name: "Input", count: 500, make: () => <Input aria-label="Name" /> },
  { name: "Field", count: 200, make: () => <Field label="Name" hint="As on the door"><Input /></Field> },
  { name: "Checkbox", count: 500, make: (index) => <Checkbox label={`Piece ${index}`} /> },
  { name: "Switch", count: 300, make: (index) => <Switch label={`Light ${index}`} /> },
  { name: "Segmented", count: 100, make: () => <Segmented label="Size" defaultValue="a" options={[{ value: "a", label: "Small" }, { value: "b", label: "Middle" }, { value: "c", label: "Large" }]} /> },
  { name: "Select", count: 200, make: () => <Select aria-label="Timber" defaultValue="1"><option value="1">Oak</option><option value="2">Ash</option></Select> },
  { name: "Slider", count: 200, make: (index) => <Slider aria-label="Angle" defaultValue={index % 100} /> },
  { name: "Dial", count: 100, make: (index) => <Dial aria-label="Volume" defaultValue={index} /> },
  { name: "Rating", count: 100, make: () => <Rating label="How was it?" defaultValue={3} /> },
  { name: "NumberStepper", count: 100, make: () => <NumberStepper aria-label="Chairs" defaultValue={3} /> },
  { name: "PinInput", count: 50, make: () => <PinInput aria-label="Code" /> },
  { name: "Progress", count: 200, make: (index) => <Progress label="Done" value={index % 100} /> },
  { name: "Meter", count: 200, make: (index) => <Meter label="Hours" value={index % 100} max={100} /> },
  { name: "Ticker", count: 200, make: (index, tick) => <Ticker>{`${index + (tick % 2)}`}</Ticker> },
  { name: "Menu", count: 200, make: (index) => <Menu label={`Actions ${index}`}><MenuItem>Edit</MenuItem><MenuItem>Copy</MenuItem><MenuItem>Delete</MenuItem></Menu> },
  { name: "Popover", count: 200, make: (index) => <Popover label="More" trigger={<Button>{index}</Button>}>Words</Popover> },
  { name: "Dialog", count: 100, make: (index) => <Dialog open={false} onClose={never} title={`Dialog ${index}`}>Words</Dialog> },
  { name: "Combobox", count: 100, make: () => <Combobox options={few} aria-label="Timber" /> },
  { name: "Combobox, 2,000 options", count: 1, make: () => <Combobox options={options} aria-label="Timber" /> },
  { name: "TagPicker", count: 50, make: () => <TagPicker aria-label="Tags" options={words.map((name) => ({ name }))} defaultValue={["Oak", "Ash"]} /> },
  { name: "DateInput", count: 100, make: () => <DateInput aria-label="Day" /> },
  { name: "Calendar", count: 12, make: () => <Calendar /> },
  { name: "EventCalendar", count: 2, make: () => <EventCalendar month="2027-02-01" events={events} /> },
  { name: "Disclosure", count: 200, make: (index) => <Disclosure title={`More ${index}`}>Words</Disclosure> },
  { name: "Accordion", count: 50, make: () => <Accordion items={few.map((option) => ({ id: option.value, title: option.label, content: "Words" }))} /> },
  { name: "Tabs", count: 50, make: () => <Tabs label="Parts" items={few.slice(0, 4).map((option) => ({ value: option.value, label: option.label, content: option.detail }))} /> },
  { name: "Table, 500 rows", count: 1, make: () => <Table label="Jobs" columns={columns} rows={rows} rowId={(row) => row.id} /> },
  { name: "Tree, 520 nodes", count: 1, make: () => <Tree label="Files" nodes={nodes} defaultExpanded={open} /> },
  { name: "Board, 200 cards", count: 1, make: () => <Board label="Jobs" columns={lanes} cards={cards} cardName={(card) => card.title} renderCard={(card) => <BoardCard title={card.title} />} onMove={never} /> },
  { name: "SortableList, 200 rows", count: 1, make: () => <SortableList label="Order" items={items} itemName={(item) => item.name} renderItem={(item) => item.name} onReorder={never} /> },
  { name: "SwipeRow", count: 100, make: (index) => <SwipeRow name={wood(index)} actions={[{ label: "Archive", icon: <Dot />, onSelect: never }]}>{wood(index)}</SwipeRow> },
  { name: "LineChart, 365 points", count: 4, make: () => <LineChart label="Balance" series={series} data={points} /> },
  { name: "BarChart", count: 10, make: () => <BarChart label="Work" series={series} data={points.slice(0, 12)} /> },
  { name: "ColorPicker", count: 10, make: () => <ColorPicker aria-label="Colour" defaultValue="#2277aa" /> },
  { name: "WheelPicker", count: 10, make: () => <WheelPicker label="Hour" defaultValue="3" options={few} /> },
  { name: "Carousel", count: 10, make: () => <Carousel label="Pieces">{few.map((option) => <div key={option.value}>{option.label}</div>)}</Carousel> },
  { name: "Lightbox, 24 pictures", count: 4, make: () => <Lightbox label="Work">{few.concat(few).map((option, index) => <LightboxPicture key={index} name={option.label}><Dot /></LightboxPicture>)}</Lightbox> },
  { name: "Splitter", count: 20, make: () => <Splitter className="h-20"><SplitterPane>One</SplitterPane><SplitterPane>Two</SplitterPane></Splitter> },
  { name: "CommandPalette, 1,500 commands", count: 1, make: () => <CommandPalette open onOpenChange={never} commands={commands} /> },
];
