/* The books. Everything that came in and went out, and what they make of it. */
import { Button, ButtonLink, EmptyState, Sparkline, Stat, StatGrid, Table, toast, type TableColumn } from "@bisel/react";
import { ReceiptText } from "lucide-react";

import css from "./after.css?inline";
import { chairOf, fresh, type House, type Line } from "./house.js";
import { change, hrefOf } from "./keep.js";
import { lotOf } from "./lots.js";
import { pounds } from "./money.js";
import { Stamp } from "./stamp.js";

type Row = Line & { id: string };
const whatOf = ({ kind, lot }: Line) => (kind === "aunt" ? "From your aunt" : kind === "string" ? "String" : lotOf(lot!).title);

const columns: TableColumn<Row>[] = [
  { id: "sale", header: "Sale", cell: (row) => <span className="gavel-ledger-sale tabular-nums text-ink-3">{row.sale}</span>, sortBy: (row) => row.sale, width: "4rem" },
  { id: "what", header: "What", cell: (row) => <span className="flex items-center gap-3"><span className="min-w-0 truncate">{whatOf(row)}</span>{row.kind === "bought" && <Stamp lot={row.lot!} word="Yours" yours className="gavel-ledger-stamp" />}{row.kind === "sold" && <Stamp lot={row.lot!} className="gavel-ledger-stamp" />}</span>, sortBy: whatOf },
  { id: "called", header: "Called at", numeric: true, hideBelow: "sm", cell: (row) => (row.kind === "bought" || row.kind === "sold" ? pounds(row.price) : "–"), sortBy: (row) => row.price },
  { id: "amount", header: "In or out", numeric: true, cell: (row) => <span className={row.amount > 0 ? "font-medium text-good" : "font-medium"}>{row.amount > 0 ? "+" : ""}{pounds(row.amount)}</span>, sortBy: (row) => row.amount },
];

export default function Ledger({ house }: { house: House }) {
  const rows = house.ledger.map((line, index): Row => ({ ...line, id: `${line.sale}-${line.kind}-${line.lot ?? index}` }));
  // Backwards from what there is now: what was in the purse after every sale.
  const purse = [house.purse];
  for (let sale = house.held; sale > 0; sale--) purse.unshift(purse[0] - house.ledger.filter((line) => line.sale === sale).reduce((sum, line) => sum + line.amount, 0));
  const burn = () => {
    const before = house;
    change(fresh(before.seed + 1));
    toast("The books are burnt. Nobody here has ever seen you.", { action: { label: "Not the books!", onSelect: () => change(before) } });
  };
  return (
    <div className="gavel-home">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="text-display font-semibold">The ledger</h1>
        {house.bill && <ButtonLink size="sm" icon={<ReceiptText aria-hidden />} href={hrefOf("bill")}>The last bill</ButtonLink>}
      </header>
      <StatGrid className="gavel-books">
        <Stat label="In the purse" value={pounds(house.purse)} aside={house.held > 0 ? <Sparkline className="gavel-purse-line" label="The purse, sale by sale" values={purse} labels={purse.map((_, index) => (index ? `After sale ${index}` : "To begin with"))} format={pounds} /> : undefined} />
        <Stat label="Sales sat through" value={String(house.held)} />
        <Stat label="Promises kept" value={house.held ? `${house.kept} of ${house.kept + house.broken}` : "None made"} />
        <Stat label="Your chair" value={`No. ${chairOf(house.standing).paddle}`} />
      </StatGrid>
      <Table label="In and out" columns={columns} rows={rows} rowId={(row) => row.id} narrow={(row) => (
        <span className="flex items-baseline justify-between gap-3"><span className="min-w-0"><span className="block truncate text-body">{whatOf(row)}</span><span className="block text-small text-ink-3">Sale {row.sale}{row.kind === "bought" ? `, called at ${pounds(row.price)}` : row.kind === "sold" ? `, sold on at ${pounds(row.price)}` : ""}</span></span><span className={row.amount > 0 ? "font-medium text-good tabular-nums" : "font-medium tabular-nums"}>{row.amount > 0 ? "+" : ""}{pounds(row.amount)}</span></span>
      )} empty={<EmptyState icon={<ReceiptText aria-hidden />} title="A clean page">It won’t last. Nobody has ever come here twice and kept one.</EmptyState>} />
      {house.held > 0 && <div className="flex items-center justify-between gap-4"><p className="text-small text-ink-3">It’s all kept in this browser, and nowhere else.</p><Button size="sm" onClick={burn}>Burn the books</Button></div>}
    </div>
  );
}
