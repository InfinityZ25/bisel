import { ActionBar, Button, Card, Table, toast, type TableColumn } from "@bisel/react";
import { Archive, Printer, Trash2 } from "lucide-react";
import { useState } from "react";

type Piece = { id: string; name: string; client: string; price: number };

const pieces: Piece[] = [
  { id: "0145", name: "Window seat", client: "Noémie Laurent", price: 1900 },
  { id: "0144", name: "Twelve school stools", client: "Harbour School", price: 2160 },
  { id: "0142", name: "Alder dining table", client: "Pilar Soto", price: 2480 },
  { id: "0141", name: "Oak bookcase", client: "Harbour School", price: 3900 },
  { id: "0140", name: "Walnut writing desk", client: "Idris Kane", price: 3150 },
  { id: "0138", name: "Ash bench", client: "Café Tramuntana", price: 640 },
];
const columns: TableColumn<Piece>[] = [
  { id: "name", header: "Piece", cell: (piece) => piece.name },
  { id: "client", header: "Client", cell: (piece) => piece.client, hideBelow: "sm" },
  { id: "price", header: "Price", cell: (piece) => `$${piece.price.toLocaleString("en-US")}`, numeric: true },
];

/** Choose a row and the bar rises with what can be done. It keeps to the bottom of the screen while a long list goes by, and stops under the last row. Escape lets go of them all. */
export function Selected() {
  const [rows, setRows] = useState(pieces);
  const [selected, setSelected] = useState<string[]>([]);
  const take = (what: string) => {
    toast(`${what}: ${selected.length}`, { action: { label: "Undo", onSelect: () => setRows(pieces) } });
    setRows((now) => now.filter((piece) => !selected.includes(piece.id)));
    setSelected([]);
  };
  return (
    <div className="w-full max-w-xl">
      <Card flush>
        <Table label="Pieces" columns={columns} rows={rows} rowId={(piece) => piece.id} rowLabel={(piece) => piece.name} selected={selected} onSelectedChange={setSelected} empty={<div className="p-6 text-center"><Button size="sm" onClick={() => setRows(pieces)}>Bring them back</Button></div>} />
      </Card>
      <ActionBar count={selected.length} onClear={() => setSelected([])}>
        <Button size="sm" icon={<Archive aria-hidden />} onClick={() => take("Archived")}>Archive</Button>
        <Button size="sm" icon={<Printer aria-hidden />} onClick={() => toast(`Printing ${selected.length}`)}>Print</Button>
        <Button size="sm" variant="danger" icon={<Trash2 aria-hidden />} onClick={() => take("Deleted")}>Delete</Button>
      </ActionBar>
    </div>
  );
}
