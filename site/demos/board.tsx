import { Badge, Board, BoardCard, Button, ConfirmDialog, MenuItem, Ticker, toast, type BoardColumn, type BoardMove } from "@bisel/react";
import { CalendarClock, Check, Pencil } from "lucide-react";
import { useState } from "react";

type Job = { id: string; column: string; piece: string; client: string; price: number; due?: string; late?: boolean };

const columns: BoardColumn[] = [
  { id: "enquiry", title: "Enquiry", progress: 0, hint: "Nobody is waiting for a price." },
  { id: "quoted", title: "Quoted", tone: "accent", progress: 0.35, hint: "Send a quote and it waits here." },
  { id: "shop", title: "In the shop", tone: "warn", progress: 0.7, hint: "The benches are free." },
  { id: "delivered", title: "Delivered", tone: "good", progress: 1, hint: "Nothing delivered this month." },
];

const start: Job[] = [
  { id: "0145", column: "enquiry", piece: "Window seat", client: "Noémie Laurent", price: 1900 },
  { id: "0144", column: "enquiry", piece: "Twelve school stools", client: "Harbour School", price: 2160, due: "8 Mar" },
  { id: "0142", column: "quoted", piece: "Alder dining table", client: "Pilar Soto", price: 2480, due: "19 Feb" },
  { id: "0141", column: "shop", piece: "Oak bookcase", client: "Harbour School", price: 3900, due: "2 Feb", late: true },
  { id: "0140", column: "shop", piece: "Walnut writing desk", client: "Idris Kane", price: 3150, due: "26 Feb" },
];

/** Pick a card up: every column it can go to says so, and its place waits for it. Throw it and it lands at your speed. A right click opens its menu; Alt and an arrow does it from the keyboard. */
export function Jobs() {
  const [jobs, setJobs] = useState(start);
  const total = (column: string) => jobs.filter((job) => job.column === column).reduce((sum, job) => sum + job.price, 0);
  const move = (job: Job, column: string) => setJobs((now) => now.map((each) => (each.id === job.id ? { ...each, column } : each)));
  return (
    <Board
      className="h-[30rem] w-full"
      label="Jobs"
      columns={columns.map((column) => ({ ...column, summary: <span className="flex justify-between">Worth <Ticker className="font-medium text-ink-2">{`$${total(column.id).toLocaleString("en-US")}`}</Ticker></span> }))}
      cards={jobs}
      cardName={(job) => job.piece}
      onMove={(job, to) => move(job, to.column)}
      menu={(job) => <MenuItem icon={<Pencil aria-hidden />} onSelect={() => toast(`Editing ${job.piece}`)}>Edit</MenuItem>}
      renderCard={(job) => (
        <BoardCard
          title={job.piece}
          onOpen={() => toast(job.piece, { description: `${job.client} · JOB-${job.id}` })}
          subtitle={job.client}
          meta={job.due && <>{job.late && <Badge tone="bad">Late</Badge>}<span className="inline-flex items-center gap-1"><CalendarClock aria-hidden className="size-3.5" />{job.due}</span></>}
          value={`$${job.price.toLocaleString("en-US")}`}
          action={job.column === "shop" && <Button size="sm" icon={<Check aria-hidden />} onClick={() => move(job, "delivered")}>Deliver</Button>}
        />
      )}
    />
  );
}

/** With an order of its own: cards make way for the one you're holding, and it lands between them. */
export function Ordered() {
  const [jobs, setJobs] = useState(start);
  const place = (job: Job, to: BoardMove) =>
    setJobs((now) => {
      const rest = now.filter((each) => each.id !== job.id);
      const at = to.before ? rest.findIndex((each) => each.id === to.before) : rest.length;
      return rest.toSpliced(at, 0, { ...job, column: to.column });
    });
  return (
    <Board
      className="h-96 w-full"
      label="Jobs, in the order they'll be done"
      ordered
      columns={columns.slice(0, 3)}
      cards={jobs}
      cardName={(job) => job.piece}
      onMove={place}
      renderCard={(job) => <BoardCard title={job.piece} subtitle={job.client} />}
    />
  );
}

/** Rules about where a card may go: only those columns light up. Some moves need a question first; the card waits, and flies there once it's answered. Empty columns can fold into a strip that still takes a card. */
export function Rules() {
  const [jobs, setJobs] = useState(start.slice(1, 4));
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState<Job | null>(null);
  const move = (job: Job, column: string) => setJobs((now) => now.map((each) => (each.id === job.id ? { ...each, column } : each)));
  return (
    <>
      <Board
        className="h-80 w-full"
        label="Jobs, one step at a time"
        collapseEmpty
        columns={columns}
        cards={jobs}
        cardName={(job) => job.piece}
        canMove={(job, column) => columns.findIndex((each) => each.id === column) - columns.findIndex((each) => each.id === job.column) === 1}
        onMove={(job, to) => {
          if (to.column !== "delivered") return move(job, to.column);
          setAsked(job);
          setAsking(true);
        }}
        renderCard={(job) => <BoardCard title={job.piece} subtitle={job.client} />}
      />
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={`Has the ${asked?.piece.toLowerCase()} been delivered?`}
        description="The client gets the invoice today."
        confirmLabel="Yes, delivered"
        onConfirm={() => {
          if (asked) move(asked, "delivered");
        }}
      />
    </>
  );
}
