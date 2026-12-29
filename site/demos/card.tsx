import { Badge, Button, Card, Facts, IconButton, Well } from "@bisel/react";
import { MoreHorizontal } from "lucide-react";

/** One subject on its own surface. */
export function Basic() {
  return (
    <Card
      className="w-full max-w-md"
      title="Alder dining table"
      description="JOB-0142 · Pilar Soto"
      actions={<IconButton label="More" size="sm"><MoreHorizontal aria-hidden /></IconButton>}
      footer={<><span className="flex-1">Quoted 3 days ago</span><Button size="sm">Open</Button></>}
    >
      <Facts
        items={[
          { label: "Status", value: <Badge dot tone="warn">Waiting for timber</Badge> },
          { label: "Size", value: "2200 × 950 mm" },
          { label: "Promised for", value: "19 February" },
          { label: "Deposit", value: null },
        ]}
      />
    </Card>
  );
}

/** A well is a recess that holds cards. Its corner is theirs plus the padding between them, 14 + 10 = 24, so the two curves run parallel. */
export function Nested() {
  return (
    <Well className="grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
      <Card title="Cut" level={3}><p className="text-ink-2">Top and legs, from the two wide boards.</p></Card>
      <Card title="Glue" level={3}><p className="text-ink-2">Overnight, in the warm room.</p></Card>
    </Well>
  );
}

/** Facts in a grid, for the top of a record. */
export function Grid() {
  return <Facts className="w-full" layout="grid" items={[{ label: "Client", value: "Pilar Soto" }, { label: "Timber", value: "Alder, 40 mm" }, { label: "Hours", value: "31 of 36" }, { label: "Price", value: "$2,480.00" }]} />;
}
