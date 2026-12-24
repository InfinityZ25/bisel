import { Activity, Avatar, AvatarGroup, Badge, BarChart, BoardCard, Card, Carousel, Compare, Count, Delta, Facts, Kbd, LineChart, Meter, Stat, Steps, Tag, Tree, cn } from "bisel";
import { Archive, FileText, GripVertical, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { GrainPicture, pictures } from "../pictures.js";
import { Row } from "./pieces.js";

export const thumbs: Record<string, ReactNode> = {
  card: <Card title="The piece" className="w-60"><Facts items={[{ label: "Timber", value: "Alder" }, { label: "Finish", value: "Oil" }]} /></Card>,
  badge: <Row><Badge dot tone="good">Delivered</Badge><Badge tone="warn">Waiting</Badge><Count>8</Count><Tag color="orange">Oak</Tag></Row>,
  avatar: <Row><Avatar name="Maren Holt" size="lg" /><AvatarGroup people={[{ name: "Idris Kane" }, { name: "Pilar Soto" }, { name: "Noémie Laurent" }]} /></Row>,
  stat: <div className="w-52"><Stat label="Quoted this month" value="$18,420" note={<Delta value={0.124}>on November</Delta>} /></div>,
  table: <div className="w-64 overflow-hidden rounded-card text-small lifted">{[["Piece", "Price"], ["Alder dining table", "$2,480"], ["Oak bookcase", "$3,900"], ["Ash bench", "$640"]].map(([a, b], index) => <div key={a} className={cn("flex justify-between border-b border-line px-4 py-2 last:border-0", index ? "text-ink-2" : "text-caption text-ink-3")}><span className={index ? "font-medium text-ink" : ""}>{a}</span><span className="tabular-nums">{b}</span></div>)}</div>,
  chart: <div className="w-60"><BarChart label="Hours by week" height={110} series={[{ name: "Hours" }]} data={[42, 58, 51, 70, 64, 82].map((value, index) => ({ label: `W${45 + index}`, values: [value] }))} /></div>,
  "line-chart": <div className="w-60"><LineChart label="Enquiries by week" height={110} series={[{ name: "Enquiries" }]} data={[12, 15, 11, 18, 17, 24, 22, 31].map((value, index) => ({ label: `W${43 + index}`, values: [value] }))} /></div>,
  meter: <div className="flex w-60 items-center gap-5"><Meter shape="ring" size={84} label="Timber store" parts={[{ label: "Oak", value: 46 }, { label: "Alder", value: 24 }]}><span className="text-body font-semibold text-ink">70%</span></Meter><div className="flex-1"><Meter detailed label="Budget" value={62} /></div></div>,
  carousel: <div className="w-60"><Carousel label="Pictures" width="72%">{pictures.slice(0, 5).map(({ id, Picture }) => <Picture key={id} className="aspect-3/2 w-full rounded-item" />)}</Carousel></div>,
  compare: <Compare label="Oak before and after oiling" before={<GrainPicture className="brightness-120 contrast-75 saturate-[0.35]" />} after={<GrainPicture />} defaultValue={46} className="aspect-3/2 w-52" />,
  board: <div className="flex w-64 gap-2"><div className="well flex-1 p-2"><div className="rounded-card p-3 lifted"><BoardCard title="Oak bookcase" subtitle="Harbour School" value="$3,900" /></div></div><div className="well w-16" /></div>,
  "sortable-list": <div className="grid w-56 gap-1 rounded-card p-1.5 text-small lifted">{["Cut the boards", "Glue up", "Sand and oil"].map((step, index) => <div key={step} className={cn("flex h-9 items-center gap-2 rounded-item px-2.5", index === 1 && "translate-x-2 lifted")}><GripVertical className="size-4 text-ink-3" />{step}</div>)}</div>,
  "swipe-row": <div className="flex h-14 w-64 items-stretch overflow-clip rounded-card bg-well shadow-well"><div className="flex flex-1 items-center gap-2.5 rounded-card bg-surface px-3 text-small shadow-card"><Avatar name="Pilar Soto" size="sm" /><span className="font-medium">Pilar Soto</span></div><div className="flex w-24 items-center justify-around"><span className="grid size-9 place-items-center rounded-full bg-accent text-on-accent"><Archive className="size-4" /></span><span className="grid size-9 place-items-center rounded-full bg-bad-soft text-bad"><Trash2 className="size-4" /></span></div></div>,
  "event-calendar": <div className="grid w-60 grid-cols-5 overflow-hidden rounded-card text-micro text-ink-3 lifted">{Array.from({ length: 10 }, (_, day) => <div key={day} className="h-14 border-e border-b border-line p-1.5 nth-[5n]:border-e-0 nth-[n+6]:border-b-0">{day + 8}{day === 1 && <span className="mt-1 block h-3 rounded-[4px] bg-accent-soft" />}{day === 8 && <span className="mt-1 block h-3 rounded-[4px] bg-good-soft" />}</div>)}</div>,
  activity: <Activity label="Example" items={[{ id: "1", person: { name: "Maren Holt" }, action: "sent the quote", date: "2026-12-14T09:00:00Z" }, { id: "2", icon: <FileText />, action: "Pilar accepted it", date: "2026-12-16T09:00:00Z" }]} />,
  steps: <div className="w-64"><Steps label="A new piece" steps={[{ label: "Draw" }, { label: "Build" }, { label: "Deliver" }]} current={1} /></div>,
  tree: <div className="w-56"><Tree label="Files" nodes={[{ id: "d", name: "Drawings", children: [{ id: "r4", name: "Revision 04.pdf" }, { id: "r3", name: "Revision 03.pdf" }] }, { id: "p", name: "Photos", children: [] }]} defaultExpanded={["d"]} /></div>,
  disclosure: <div className="w-60 divide-y divide-line border-y border-line text-body text-ink">{["How long does it take?", "Can I change the timber?", "Do you deliver?"].map((question) => <div key={question} className="flex items-center gap-2.5 py-2.5 font-medium"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="size-4 text-ink-3"><path d="m9 18 6-6-6-6" /></svg>{question}</div>)}</div>,
  kbd: <Row><Kbd>⌘</Kbd><Kbd>K</Kbd><Kbd>Esc</Kbd></Row>,
};
