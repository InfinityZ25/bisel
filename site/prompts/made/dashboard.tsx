import { Badge, BarChart, Button, Card, ChartHeader, Delta, Dialog, EmptyState, Field, FieldRow, FilterBar, FilterSelect, Form, FormActions, Input, PageHeader, Pagination, SearchInput, Select, Sparkline, Stat, StatGrid, SubmitButton, Table, Textarea, fold, formatDate, toast, type TableColumn, type Tone } from "@bisel/react";
import { Plus } from "lucide-react";
import { useState } from "react";

type State = "waiting" | "stand" | "ready" | "home";
type Kind = "brakes" | "wheels" | "gears" | "frame";
type Repair = { id: string; bike: string; owner: string; kind: Kind; state: State; promised: string; price: number };

const states: Record<State, { name: string; tone: Tone }> = { waiting: { name: "Waiting for parts", tone: "warn" }, stand: { name: "On the stand", tone: "accent" }, ready: { name: "Ready", tone: "good" }, home: { name: "Gone home", tone: "neutral" } };
const kinds: Record<Kind, string> = { brakes: "Brakes", wheels: "Wheels", gears: "Gears", frame: "Frame" };
const stateOptions = (Object.keys(states) as State[]).map((value) => ({ value, label: states[value].name }));
const kindOptions = (Object.keys(kinds) as Kind[]).map((value) => ({ value, label: kinds[value] }));

const start: Repair[] = [
  { id: "R-318", bike: "Green Mixte", owner: "Noémie Laurent", kind: "gears", state: "stand", promised: "2027-02-04", price: 96 },
  { id: "R-317", bike: "Cargo, long tail", owner: "Harbour School", kind: "brakes", state: "waiting", promised: "2027-02-05", price: 214 },
  { id: "R-316", bike: "Red tourer", owner: "José Ibarra", kind: "wheels", state: "ready", promised: "2027-02-03", price: 78 },
  { id: "R-315", bike: "Folding, sixteen inch", owner: "Idris Kane", kind: "gears", state: "stand", promised: "2027-02-04", price: 42 },
  { id: "R-314", bike: "Tandem, the blue one", owner: "Maximiliana Featherstonehaugh-Villavicencio de la Torre", kind: "wheels", state: "waiting", promised: "2027-02-09", price: 388 },
  { id: "R-313", bike: "Child’s, with bell", owner: "Pilar Soto", kind: "brakes", state: "ready", promised: "2027-02-02", price: 18 },
  { id: "R-312", bike: "Steel racer", owner: "Tomás Vidal", kind: "frame", state: "stand", promised: "2027-02-11", price: 640 },
  { id: "R-311", bike: "Black roadster", owner: "Ottoline Rook", kind: "brakes", state: "home", promised: "2027-01-29", price: 54 },
  { id: "R-310", bike: "Gravel, size 58", owner: "Bram Achterberg", kind: "gears", state: "home", promised: "2027-01-29", price: 88 },
  { id: "R-309", bike: "Post bike", owner: "Quay Couriers", kind: "wheels", state: "home", promised: "2027-01-28", price: 120 },
  { id: "R-308", bike: "Post bike, spare", owner: "Quay Couriers", kind: "brakes", state: "home", promised: "2027-01-28", price: 72 },
  { id: "R-307", bike: "Yellow step-through", owner: "Ama Darko", kind: "frame", state: "home", promised: "2027-01-27", price: 260 },
  { id: "R-306", bike: "Unicycle", owner: "Jo Li", kind: "wheels", state: "home", promised: "2027-01-26", price: 25 },
];
const PAGE = 8;
const money = (value: number) => `$${value.toLocaleString("en-US")}`;
const day = (date: string) => formatDate(date, "en", { day: "numeric", month: "short" });
const days = [
  { label: "Mon", values: [14, 11] },
  { label: "Tue", values: [17, 12] },
  { label: "Wed", values: [12, 15] },
  { label: "Thu", values: [19, 13] },
  { label: "Fri", values: [22, 18] },
  { label: "Sat", values: [27, 21] },
];

const StateBadge = ({ state }: { state: State }) => <Badge dot tone={states[state].tone}>{states[state].name}</Badge>;
const columns: TableColumn<Repair>[] = [
  { id: "bike", header: "Bike", cell: ({ bike, id }) => <><span className="font-medium text-ink">{bike}</span> <span className="text-small text-ink-3">{id}</span></>, sortBy: ({ bike }) => bike },
  { id: "owner", header: "For", cell: ({ owner }) => <span className="block max-w-56 truncate" title={owner}>{owner}</span>, sortBy: ({ owner }) => owner },
  { id: "kind", header: "What", cell: ({ kind }) => kinds[kind], sortBy: ({ kind }) => kinds[kind], hideBelow: "md" },
  { id: "state", header: "State", cell: ({ state }) => <StateBadge state={state} />, sortBy: ({ state }) => Object.keys(states).indexOf(state) },
  { id: "promised", header: "Promised", cell: ({ promised }) => day(promised), sortBy: ({ promised }) => promised, numeric: true },
  { id: "price", header: "Price", cell: ({ price }) => money(price), sortBy: ({ price }) => price, numeric: true },
];

export default function Dashboard() {
  const [repairs, setRepairs] = useState(start);
  const [text, setText] = useState("");
  const [state, setState] = useState<State | "">("");
  const [kind, setKind] = useState<Kind | "">("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);

  const words = fold(text).split(/\s+/).filter(Boolean);
  const shown = repairs.filter((each) => (!state || each.state === state) && (!kind || each.kind === kind) && words.every((word) => fold(`${each.bike} ${each.owner} ${each.id}`).includes(word)));
  /** What narrows it starts from the first page again. */
  const narrowing = <Value,>(set: (value: Value) => void) => (value: Value) => {
    set(value);
    setPage(1);
  };
  const clear = () => {
    setPage(1);
    setText("");
    setState("");
    setKind("");
  };

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-8">
      <PageHeader title="The workshop" description="Wednesday 3 February. Two bikes are waiting to be fetched." actions={<Button variant="primary" icon={<Plus aria-hidden />} onClick={() => setAdding(true)}>New repair</Button>} />

      <StatGrid>
        <Stat label="On the stand" value={repairs.filter((each) => each.state === "stand").length} note="Room for five" />
        <Stat label="Taken this week" value="$1,284" note={<Delta value={0.18}>on last week</Delta>} aside={<Sparkline label="What was taken in the last eight weeks" values={[820, 910, 760, 980, 1040, 990, 1088, 1284]} />} />
        <Stat label="Days until it’s done" value="2.4" note={<Delta value={-0.2} lowerIsBetter>on January</Delta>} />
      </StatGrid>

      <Card>
        <ChartHeader title="Bikes that came in" value="111 this week" note="21 more than the one before" />
        <BarChart label="Bikes that came in on each day of this week and the last. Saturday was the busiest, with 27." series={[{ name: "This week" }, { name: "Last week", tone: "muted" }]} data={days} height={180} />
      </Card>

      <section aria-label="Repairs" className="grid gap-3">
        <FilterBar label="Repairs" active={Boolean(text || state || kind)} onClear={clear} aside={`${shown.length} of ${repairs.length}`}>
          <SearchInput aria-label="Search repairs" placeholder="Bike, name or number" value={text} onValueChange={narrowing(setText)} shortcut="/" className="w-full sm:w-64" />
          <FilterSelect label="State" all="Any" value={state} onValueChange={narrowing(setState)} options={stateOptions} />
          <FilterSelect label="What" all="Anything" value={kind} onValueChange={narrowing(setKind)} options={kindOptions} />
        </FilterBar>
        <Table
          label="Repairs"
          columns={columns}
          rows={shown}
          rowId={(repair) => repair.id}
          defaultSort={{ column: "state", direction: "asc" }}
          onSortChange={() => setPage(1)}
          page={page}
          pageSize={PAGE}
          narrow={({ owner, state, promised, price }) => (
            <div className="mt-1 grid gap-1.5 text-small text-ink-2">
              <p className="truncate">{owner}</p>
              <p className="flex items-center gap-2"><StateBadge state={state} />{day(promised)}<span className="ms-auto font-medium text-ink tabular-nums">{money(price)}</span></p>
            </div>
          )}
          empty={<EmptyState title="No repair like that" action={<Button onClick={clear}>Show all of them</Button>}>Try fewer words, or another state.</EmptyState>}
        />
        {shown.length > PAGE && <Pagination page={page} pageSize={PAGE} total={shown.length} onPageChange={setPage} />}
      </section>

      <Dialog sheet open={adding} onClose={() => setAdding(false)} title="New repair">
        <Form
          onSubmit={(data) => {
            const [bike, owner] = [String(data.get("bike")), String(data.get("owner"))];
            setRepairs((all) => [{ id: `R-${319 + all.length - start.length}`, bike, owner, kind: data.get("kind") as Kind, state: "waiting", promised: "2027-02-10", price: 0 }, ...all]);
            setAdding(false);
            toast.good(`${bike} is on the list`);
          }}
        >
          <Field label="Bike" name="bike" hint="How you’d know it among the others."><Input required /></Field>
          <FieldRow>
            <Field label="For" name="owner"><Input required autoComplete="off" /></Field>
            <Field label="What" name="kind"><Select>{kindOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</Select></Field>
          </FieldRow>
          <Field label="What they said" name="said" optional><Textarea rows={2} /></Field>
          <FormActions><SubmitButton>Take it in</SubmitButton></FormActions>
        </Form>
      </Dialog>
    </main>
  );
}
