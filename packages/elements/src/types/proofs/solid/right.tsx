import { createSignal } from "solid-js";
import type { BiselDialogElement, TableColumn } from "@bisel/elements";
import "@bisel/elements/solid";

type Quote = { id: string; client: string };
const columns: TableColumn<Quote>[] = [{ id: "client", header: "Client" }];

export function Quotes(props: { quotes: Quote[] }) {
  const [on, setOn] = createSignal(false);
  let dialog!: BiselDialogElement;
  return (
    <bisel-card title="Quotes" class="mt-4" id="quotes">
      <bisel-switch label="Only mine" end name="mine" required prop:checked={on()} onChecked-change={(event) => setOn(event.detail)} />
      <bisel-input type="email" placeholder="Email" value="a" onInput={(event) => event.currentTarget.value.trim()} />
      <bisel-table label="Quotes" prop:columns={columns} prop:rows={props.quotes} prop:rowId={(quote: Quote) => quote.id} max-height="24rem" onOpen={(event) => event.detail} />
      <bisel-button variant="danger" onClick={() => dialog.show()}>Delete</bisel-button>
      <bisel-dialog ref={dialog} title="Delete it?" prop:open={on()} onClose={() => setOn(false)}>
        <bisel-part slot="actions"><bisel-button>Delete it</bisel-button></bisel-part>
      </bisel-dialog>
    </bisel-card>
  );
}
