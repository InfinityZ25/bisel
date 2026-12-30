<script lang="ts">
  import type { BiselDialogElement, TableColumn } from "@bisel/elements";

  type Quote = { id: string; client: string };
  let { quotes }: { quotes: Quote[] } = $props();
  const columns: TableColumn<Quote>[] = [{ id: "client", header: "Client" }];
  let on = $state(false);
  let email = $state("");
  let dialog: BiselDialogElement;
</script>

<bisel-card title="Quotes" class="mt-4" id="quotes">
  <bisel-switch label="Only mine" end name="mine" required checked={on} onchecked-change={(event) => (on = event.detail)}></bisel-switch>
  <bisel-input type="email" placeholder="Email" value={email} oninput={(event) => (email = event.currentTarget.value)}></bisel-input>
  <bisel-slider aria-label="Amount" min="0" max={10} value={3} onvalue-change={(event) => event.detail.toFixed()}></bisel-slider>
  <bisel-table label="Quotes" {columns} rows={quotes} rowId={(quote) => quote.id} max-height="24rem" onopen={(event) => event.detail}></bisel-table>
  <bisel-button variant="danger" onclick={() => dialog.show()}>Delete</bisel-button>
  <bisel-dialog bind:this={dialog} title="Delete it?" open={on} onclose={() => (on = false)}>
    <bisel-part slot="actions"><bisel-button>Delete it</bisel-button></bisel-part>
  </bisel-dialog>
</bisel-card>
