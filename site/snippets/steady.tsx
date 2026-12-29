import { Badge, Table, type TableColumn } from "@bisel/react";

type Job = { id: string; piece: string; state: string };

type JobsProps = {
  jobs: Job[];
  chosen: string[];
  onChoose: (ids: string[]) => void;
};

// Outside the component, so they're the same ones every time.
const columns: TableColumn<Job>[] = [
  { id: "piece", header: "Piece", cell: (job) => job.piece },
  { id: "state", header: "State", cell: (job) => <Badge>{job.state}</Badge> },
];

export function Jobs({ jobs, chosen, onChoose }: JobsProps) {
  return (
    <Table
      label="Jobs"
      columns={columns}
      rows={jobs}
      rowId={(job) => job.id}
      rowLabel={(job) => job.piece}
      selected={chosen}
      // What it calls can be new every time. That costs nothing.
      onSelectedChange={(ids) => onChoose(ids)}
    />
  );
}
