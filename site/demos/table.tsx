import { Badge, Button, Card, EmptyState, IconButton, Pagination, Table, type TableColumn, type Tone } from "@bisel/react";
import { Hammer, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

type Job = { id: string; piece: string; client: string; status: string; tone: Tone; hours: number; price: number };

const jobs: Job[] = [
  { id: "0142", piece: "Alder dining table", client: "Pilar Soto", status: "Waiting for timber", tone: "warn", hours: 31, price: 2480 },
  { id: "0141", piece: "Oak bookcase", client: "Harbour School", status: "In the shop", tone: "accent", hours: 54, price: 3900 },
  { id: "0140", piece: "Walnut writing desk", client: "Idris Kane", status: "In the shop", tone: "accent", hours: 42, price: 3150 },
  { id: "0138", piece: "Ash bench", client: "Café Tramuntana", status: "Delivered", tone: "good", hours: 12, price: 640 },
];

const money = (amount: number) => `$${amount.toLocaleString("en-US")}`;

const columns: TableColumn<Job>[] = [
  { id: "piece", header: "Piece", cell: (job) => job.piece, sortBy: (job) => job.piece },
  { id: "client", header: "Client", cell: (job) => job.client, sortBy: (job) => job.client, hideBelow: "md" },
  { id: "status", header: "Status", cell: (job) => <Badge dot tone={job.tone}>{job.status}</Badge> },
  { id: "hours", header: "Hours", cell: (job) => job.hours, sortBy: (job) => job.hours, numeric: true, hideBelow: "md", footer: 139 },
  { id: "price", header: "Price", cell: (job) => money(job.price), sortBy: (job) => job.price, numeric: true, footer: "$10,170" },
];

/** Sort it and each row goes to its new place. Columns leave by the table's own width, not the screen's, and below 576 pixels each row becomes a small card. */
export function Records() {
  return (
    <Card flush title="Jobs" className="w-full">
      <Table
        label="Jobs"
        columns={columns}
        rows={jobs}
        rowId={(job) => job.id}
        href={(job) => `#job-${job.id}`}
        defaultSort={{ column: "price", direction: "desc" }}
        narrow={(job) => (
          <div className="mt-1 flex items-center justify-between gap-3 text-small text-ink-3">
            <Badge dot tone={job.tone}>{job.status}</Badge>
            <span className="font-medium text-ink tabular-nums">{money(job.price)}</span>
          </div>
        )}
      />
    </Card>
  );
}

const more: Job[] = [
  { id: "0145", piece: "Window seat", client: "Noémie Laurent", status: "Enquiry", tone: "neutral", hours: 18, price: 1900 },
  { id: "0144", piece: "Twelve school stools", client: "Harbour School", status: "Quoted", tone: "accent", hours: 26, price: 2160 },
  { id: "0137", piece: "Cherry side table", client: "Tomás Vidal", status: "Delivered", tone: "good", hours: 9, price: 520 },
];

/** Rows that can be chosen: one by one, a run of them with Shift, or by drawing down the boxes with the mouse. Neighbours become one block. Rows open as they arrive and close as they go. */
export function Selection() {
  const [rows, setRows] = useState(jobs);
  const [selected, setSelected] = useState(["0141", "0140"]);
  const next = more.find((job) => !rows.includes(job));
  const remove = () => {
    setRows(rows.filter((job) => !selected.includes(job.id)));
    setSelected([]);
  };
  return (
    <Card
      flush
      title="Send to the shop"
      description={`${selected.length} of ${rows.length} chosen`}
      actions={
        <>
          <Button size="sm" icon={<Plus aria-hidden />} disabled={!next} onClick={() => next && setRows([rows[0], next, ...rows.slice(1)])}>Add</Button>
          <Button size="sm" variant="danger" icon={<Trash2 aria-hidden />} disabled={!selected.length} onClick={remove} className="max-sm:hidden">Remove</Button>
          <IconButton size="sm" variant="danger" label="Remove" disabled={!selected.length} onClick={remove} className="sm:hidden"><Trash2 aria-hidden /></IconButton>
        </>
      }
      className="w-full"
    >
      <Table label="Jobs to send" columns={columns.slice(0, 3)} rows={rows} rowId={(job) => job.id} rowLabel={(job) => job.piece} selected={selected} onSelectedChange={setSelected} narrow={(job) => <div className="mt-1"><Badge dot tone={job.tone}>{job.status}</Badge></div>} empty={<EmptyState icon={<Hammer aria-hidden />} title="Nothing to send" action={<Button size="sm" onClick={() => setRows(jobs)}>Start again</Button>} />} />
    </Card>
  );
}

const timbers = ["Alder", "Ash", "Beech", "Cherry", "Elm", "Maple", "Oak", "Walnut"];
const boards = Array.from({ length: 24 }, (_, index) => ({ id: String(index + 1), timber: timbers[(index * 5) % 8], length: 900 + ((index * 370) % 1700), thick: [20, 26, 32, 40][index % 4] }));

/** Given the most height it may take, the rows scroll and the headings and totals stay. */
export function Tall() {
  return (
    <Card flush title="Boards on the rack" className="w-full max-w-lg">
      <Table
        label="Boards"
        maxHeight="17rem"
        columns={[
          { id: "timber", header: "Timber", cell: (board) => board.timber, sortBy: (board) => board.timber, footer: `${boards.length} boards` },
          { id: "thick", header: "Thickness", cell: (board) => `${board.thick} mm`, sortBy: (board) => board.thick, numeric: true },
          { id: "length", header: "Length", cell: (board) => `${board.length} mm`, sortBy: (board) => board.length, numeric: true },
        ]}
        rows={boards}
        rowId={(board) => board.id}
      />
    </Card>
  );
}

/** A long list, in parts. The numbers keep their places, and the mark goes to the page. */
export function Pages() {
  const [page, setPage] = useState(2);
  return <Pagination className="max-w-2xl" page={page} pageSize={25} total={294} onPageChange={setPage} />;
}

/** Nothing to list, and what to do about it. */
export function Empty() {
  return (
    <Card flush title="Jobs" className="w-full max-w-md">
      <Table label="Jobs" columns={columns} rows={[]} rowId={(job) => job.id} empty={<EmptyState icon={<Hammer aria-hidden />} title="No jobs yet">Accept a quote and it lands here.</EmptyState>} />
    </Card>
  );
}
