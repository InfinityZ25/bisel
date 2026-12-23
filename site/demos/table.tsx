import { Badge, Card, EmptyState, Pagination, Table, type TableColumn, type Tone } from "bisel";
import { Hammer } from "lucide-react";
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

/** Sort it, open a row, narrow the window. Columns leave by the table's own width, not the screen's, and below 576 pixels each row becomes a small card. */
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

/** Rows that can be chosen. The box at the top stands for them all. */
export function Selection() {
  const [selected, setSelected] = useState(["0141"]);
  return (
    <Card flush title="Send to the shop" description={`${selected.length} of ${jobs.length} chosen`} className="w-full">
      <Table label="Jobs to send" columns={columns.slice(0, 3)} rows={jobs} rowId={(job) => job.id} rowLabel={(job) => job.piece} selected={selected} onSelectedChange={setSelected} />
    </Card>
  );
}

/** A long list, in parts. */
export function Pages() {
  const [page, setPage] = useState(2);
  return <Pagination className="w-full max-w-md" page={page} pageSize={25} total={142} onPageChange={setPage} />;
}

/** Nothing to list, and what to do about it. */
export function Empty() {
  return (
    <Card flush title="Jobs" className="w-full max-w-md">
      <Table label="Jobs" columns={columns} rows={[]} rowId={(job) => job.id} empty={<EmptyState icon={<Hammer aria-hidden />} title="No jobs yet">Accept a quote and it lands here.</EmptyState>} />
    </Card>
  );
}
