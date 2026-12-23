import { Badge, Board, BoardCard, Button, MenuItem, toast, type BoardColumn, type BoardMove } from "bisel";
import { CalendarClock, Check, Pencil } from "lucide-react";
import { useState } from "react";

type Job = { id: string; column: string; piece: string; client: string; price: number; due?: string; late?: boolean };

const columns: BoardColumn[] = [
  { id: "enquiry", title: "Enquiry", hint: "Nobody is waiting for a price." },
  { id: "quoted", title: "Quoted", tone: "accent", hint: "Send a quote and it waits here." },
  { id: "shop", title: "In the shop", tone: "warn", hint: "The benches are free." },
  { id: "delivered", title: "Delivered", tone: "good", hint: "Nothing delivered this month." },
];

const start: Job[] = [
  { id: "0145", column: "enquiry", piece: "Window seat", client: "Noémie Laurent", price: 1900 },
  { id: "0144", column: "enquiry", piece: "Twelve school stools", client: "Harbour School", price: 2160, due: "8 Mar" },
  { id: "0142", column: "quoted", piece: "Alder dining table", client: "Pilar Soto", price: 2480, due: "19 Feb" },
  { id: "0141", column: "shop", piece: "Oak bookcase", client: "Harbour School", price: 3900, due: "2 Feb", late: true },
  { id: "0140", column: "shop", piece: "Walnut writing desk", client: "Idris Kane", price: 3150, due: "26 Feb" },
];

/** Puts the job in its new column, before another job or at the end. */
function place(jobs: Job[], job: Job, to: BoardMove): Job[] {
  const rest = jobs.filter((each) => each.id !== job.id);
  const at = to.before ? rest.findIndex((each) => each.id === to.before) : rest.length;
  return rest.toSpliced(at, 0, { ...job, column: to.column });
}

/** Drag a card and throw it: it lands with the speed you gave it. Or use its menu, or hold Alt and press an arrow. On a phone the columns snap into place one at a time. */
export function Jobs() {
  const [jobs, setJobs] = useState(start);
  const total = (column: string) => jobs.filter((job) => job.column === column).reduce((sum, job) => sum + job.price, 0);
  return (
    <Board
      className="h-[30rem] w-full"
      label="Jobs"
      columns={columns.map((column) => ({ ...column, summary: <span className="flex justify-between">Worth <span className="font-medium text-ink-2 tabular-nums">${total(column.id).toLocaleString("en-US")}</span></span> }))}
      cards={jobs}
      cardName={(job) => job.piece}
      onMove={(job, to) => setJobs((now) => place(now, job, to))}
      menu={(job) => <MenuItem icon={<Pencil aria-hidden />} onSelect={() => toast(`Editing ${job.piece}`)}>Edit</MenuItem>}
      renderCard={(job) => (
        <BoardCard
          title={job.piece}
          onOpen={() => toast(job.piece, { description: `${job.client} · JOB-${job.id}` })}
          subtitle={job.client}
          meta={job.due && <>{job.late && <Badge tone="bad">Late</Badge>}<span className="inline-flex items-center gap-1"><CalendarClock aria-hidden className="size-3.5" />{job.due}</span></>}
          value={`$${job.price.toLocaleString("en-US")}`}
          action={job.column === "shop" && <Button size="sm" icon={<Check aria-hidden />} onClick={() => setJobs((now) => place(now, job, { column: "delivered", before: null }))}>Deliver</Button>}
        />
      )}
    />
  );
}

/** Rules about where a card may go: refused columns fade while you drag. Empty ones can fold into a strip that still takes a card. */
export function Rules() {
  const [jobs, setJobs] = useState(start.slice(1, 4));
  return (
    <Board
      className="h-80 w-full"
      label="Jobs, one step at a time"
      collapseEmpty
      columns={columns}
      cards={jobs}
      cardName={(job) => job.piece}
      canMove={(job, column) => columns.findIndex((each) => each.id === column) - columns.findIndex((each) => each.id === job.column) === 1}
      onMove={(job, to) => setJobs((now) => place(now, job, to))}
      renderCard={(job) => <BoardCard title={job.piece} subtitle={job.client} />}
    />
  );
}
