import { Badge, Button, Card, DateInput, Dialog, EmptyState, Field, Form, FormActions, IconButton, Input, Menu, MenuItem, PageHeader, SubmitButton, Table, toast, type TableColumn } from "@bisel/react";
import { MoreHorizontal, Plus, Wrench } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

type Loan = { id: string; tool: string; who: string; due: string; late?: boolean };
const first: Loan[] = [
  { id: "l1", tool: "Hammer drill", who: "Ines Aldana", due: "2027-02-19", late: true },
  { id: "l2", tool: "Tile cutter", who: "Bram Oosterhuis-Vandenberghe", due: "2027-02-24" },
  { id: "l3", tool: "Pressure washer, with the long hose and all three heads", who: "Noor Hadley", due: "2027-02-25" },
  { id: "l4", tool: "Spirit level", who: "Teo Marchetti", due: "2027-03-02" },
  { id: "l5", tool: "Long ladder", who: "Priya Raman", due: "2027-03-04" },
  { id: "l6", tool: "Sash clamps, a pair", who: "Osk Lindqvist", due: "2027-03-09" },
  { id: "l7", tool: "Wet saw", who: "Ines Aldana", due: "2027-03-11" },
];
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

export default function Loans() {
  const [loans, setLoans] = useState(first);
  const [lending, setLending] = useState(false);
  const giveBack = useCallback((loan: Loan) => {
    setLoans((all) => all.filter(({ id }) => id !== loan.id));
    toast.good(`${loan.tool} is back`, { action: { label: "Undo", onSelect: () => setLoans((all) => [...all, loan].sort((a, b) => a.due.localeCompare(b.due))) } });
  }, []);
  // In a memo and not outside, because its buttons change the list.
  const columns = useMemo<TableColumn<Loan>[]>(
    () => [
      { id: "tool", header: "Tool", cell: ({ tool }) => <span className="font-medium text-ink">{tool}</span>, sortBy: ({ tool }) => tool },
      { id: "who", header: "Who has it", cell: ({ who }) => who, sortBy: ({ who }) => who },
      { id: "due", header: "Due back", cell: ({ due, late }) => <span className="inline-flex items-center gap-2 whitespace-nowrap">{day(due)}{late && <Badge tone="bad">Late</Badge>}</span>, sortBy: ({ due }) => due },
      { id: "back", header: "", cell: (loan) => <Button size="sm" onClick={() => giveBack(loan)}>Take it back</Button>, width: "8rem" },
    ],
    [giveBack],
  );
  return (
    <main className="min-h-dvh bg-canvas px-4 py-10 text-ink sm:px-6">
      <div className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-6">
        <PageHeader title="Loans" description="What’s out of the tool library, and when it’s due." actions={<Button variant="primary" icon={<Plus aria-hidden />} onClick={() => setLending(true)}>Lend a tool</Button>} />
        <Card flush>
          <Table
            label="Loans"
            columns={columns}
            rows={loans}
            rowId={({ id }) => id}
            empty={<EmptyState icon={<Wrench aria-hidden />} title="Everything’s on its hook" action={<Button onClick={() => setLending(true)}>Lend a tool</Button>}>Tools that are lent show here until they’re back.</EmptyState>}
            narrow={(loan) => (
              <div className="flex items-center justify-between gap-3">
                <p className="text-small text-ink-2">{loan.who}, {loan.late ? "since" : "until"} {day(loan.due)}</p>
                <Menu label={loan.tool} trigger={<IconButton size="sm" variant="ghost" label={`More about ${loan.tool}`}><MoreHorizontal aria-hidden /></IconButton>}><MenuItem onSelect={() => giveBack(loan)}>Take it back</MenuItem></Menu>
              </div>
            )}
          />
        </Card>
      </div>
      <Dialog open={lending} onClose={() => setLending(false)} title="Lend a tool" description="They get a message the day before it’s due.">
        <Form
          onSubmit={(data) => {
            setLoans((all) => [...all, { id: `l${Date.now()}`, tool: String(data.get("tool")), who: String(data.get("who")), due: String(data.get("due")) }].sort((a, b) => a.due.localeCompare(b.due)));
            setLending(false);
          }}
        >
          <Field label="Tool" name="tool"><Input required /></Field>
          <Field label="Who takes it" name="who"><Input required autoComplete="off" /></Field>
          <Field label="Due back" name="due"><DateInput required defaultValue="2027-03-05" /></Field>
          <FormActions><Button onClick={() => setLending(false)}>Not now</Button><SubmitButton>Lend it</SubmitButton></FormActions>
        </Form>
      </Dialog>
    </main>
  );
}
