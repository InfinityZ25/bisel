import { useRef, useState } from "react";
import type { BiselDialogElement, TableColumn } from "@bisel/elements";
import "@bisel/elements/react";

type Quote = { id: string; client: string };
const columns: TableColumn<Quote>[] = [{ id: "client", header: "Client" }];

export function Quotes({ quotes }: { quotes: Quote[] }) {
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<BiselDialogElement>(null);
  return (
    <bisel-card title="Quotes" className="mt-4" id="quotes">
      <bisel-switch label="Only mine" end name="mine" required checked={on} onchecked-change={(event) => setOn(event.detail)} />
      <bisel-input type="email" placeholder="Email" value="a" onInput={(event) => event.currentTarget.value.trim()} />
      <bisel-slider aria-label="Amount" min="0" max={10} value={3} onvalue-change={(event) => event.detail.toFixed()} />
      <bisel-table label="Quotes" columns={columns} rows={quotes} rowId={(quote) => quote.id} maxHeight="24rem" onopen={(event) => event.detail} />
      <bisel-button variant="danger" loading={open} onClick={() => dialog.current?.show()}>Delete</bisel-button>
      <bisel-dialog ref={dialog} title="Delete it?" open={open} onclose={() => setOpen(false)}>
        <p>It can't be undone.</p>
        <bisel-part slot="actions"><bisel-button key="go">Delete it</bisel-button></bisel-part>
      </bisel-dialog>
    </bisel-card>
  );
}
