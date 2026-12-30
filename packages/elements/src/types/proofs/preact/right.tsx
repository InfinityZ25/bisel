import { createRef } from "preact";
import type { BiselDialogElement, TableColumn } from "@bisel/elements";
import "@bisel/elements/preact";

type Quote = { id: string; client: string };
const columns: TableColumn<Quote>[] = [{ id: "client", header: "Client" }];

export function Quotes({ quotes, on, say }: { quotes: Quote[]; on: boolean; say: (on: boolean) => void }) {
  const dialog = createRef<BiselDialogElement>();
  return (
    <bisel-card title="Quotes" class="mt-4" id="quotes">
      <bisel-switch label="Only mine" end name="mine" required checked={on} onchecked-change={(event) => say(event.detail)} />
      <bisel-input type="email" placeholder="Email" value="a" onInput={(event) => event.currentTarget.value.trim()} />
      <bisel-table label="Quotes" columns={columns} rows={quotes} rowId={(quote) => quote.id} onopen={(event) => event.detail} />
      <bisel-button variant="danger" onClick={() => dialog.current?.show()}>Delete</bisel-button>
      <bisel-dialog ref={dialog} title="Delete it?" onclose={() => say(false)}>
        <bisel-part slot="actions"><bisel-button key="go">Delete it</bisel-button></bisel-part>
      </bisel-dialog>
    </bisel-card>
  );
}
