<script>
  import Row from "./Row.svelte";
  import { flip } from "svelte/animate";

  let s = $state({
    body: true, extra: false, footer: true, second: false, icon: true, title: "Quotes",
    items: ["a", "b", "c", "d"], entries: ["Rename", "Duplicate", "Share"], open: false, note: false, more: true, saving: false,
    name: "Alder", on: false, amount: 30, log: [], label: "Save", error: "",
    rows: [{ id: 1, name: "Alder table", state: "Open" }, { id: 2, name: "Birch shelf", state: "Sent" }, { id: 3, name: "Cedar box", state: "Paid" }],
    columns: [{ id: "name", header: "Quote" }, { id: "state", header: "State" }],
    mixed: true,
  });
  window.state = s;
  window.snap = () => $state.snapshot(s);
</script>

<main>
  <h1>Svelte</h1>
  <bisel-card id="card" title={s.title}>
    {#if s.body}<p id="body">Body</p>{/if}
    {#if s.extra}<p id="extra">Extra</p>{/if}
    {#if s.second}<p class="pair">One</p><p class="pair">Two</p>{/if}
    <ul id="list">{#each s.items as item (item)}<Row name={item} />{/each}</ul>
    {#each s.items as item (item)}<Row name={`direct-${item}`} />{/each}
    <p id="last">Last</p>
    {#if s.footer}
      <bisel-part slot="footer">
        <bisel-button id="foot" onclick={() => s.log.push("foot")}>Foot</bisel-button>
        {#if s.second}<bisel-button class="foot-pair">F1</bisel-button><bisel-button class="foot-pair">F2</bisel-button>{/if}
      </bisel-part>
    {/if}
  </bisel-card>

  <bisel-card id="slotted" title="Slot attributes">
    <p>Body</p>
    {#if s.mixed}<p class="mixed">Mixed</p><bisel-button slot="footer" class="mixed">Mixed foot</bisel-button>{/if}
    <p id="after">After</p>
    {#if s.extra}<bisel-button slot="footer" id="alone">Alone</bisel-button>{/if}
  </bisel-card>

  <bisel-menu id="menu" label="Actions" align="start">
    {#if s.more}<bisel-menu-item id="first" onselect={() => s.log.push("first")}>First</bisel-menu-item>{/if}
    {#each s.entries as entry (entry)}<bisel-menu-item class="entry" onselect={() => s.log.push(entry)}>{entry}</bisel-menu-item>{/each}
    <bisel-submenu label="Move to">{#each s.entries as entry (entry)}<bisel-menu-item onselect={() => s.log.push(`to ${entry}`)}>To {entry}</bisel-menu-item>{/each}</bisel-submenu>
  </bisel-menu>

  <bisel-button id="open" onclick={() => (s.open = true)}>Open</bisel-button>
  <bisel-dialog id="dialog" title="Rename" open={s.open} onclose={() => (s.open = false)}>
    <bisel-field label="Name" hint="Seen by everyone" error={s.error || undefined}><bisel-input id="inside" value={s.name} oninput={(event) => (s.name = event.currentTarget.value)}></bisel-input></bisel-field>
    {#if s.note}<p id="note">A note</p>{/if}
    <ol>{#each s.items as item (item)}<li class="dialog-item">{item}</li>{/each}</ol>
    <bisel-part slot="actions">
      {#if s.more}<bisel-button id="more" onclick={() => (s.note = !s.note)}>Note</bisel-button>{/if}
      <bisel-button id="ok" variant="primary" loading={s.saving} onclick={() => s.log.push("ok")}>{s.label}</bisel-button>
    </bisel-part>
  </bisel-dialog>

  <form id="form">
    <bisel-field label="Client" name="client"><bisel-input id="client" value={s.name} oninput={(event) => (s.name = event.currentTarget.value)} required></bisel-input></bisel-field>
    <bisel-switch id="switch" name="news" label="News" checked={s.on} onchange={(event) => (s.on = event.currentTarget.checked)}></bisel-switch>
    <bisel-switch id="switch2" label="The same" checked={s.on} onchecked-change={(event) => (s.on = event.detail)}></bisel-switch>
    <bisel-slider id="slider" aria-label="Amount" value={s.amount} onvalue-change={(event) => (s.amount = event.detail)}></bisel-slider>
  </form>
  <p id="said">{s.name} {s.on} {s.amount}</p>

  <bisel-button id="icons">{#if s.icon}<bisel-part slot="icon"><svg class="mark" viewBox="0 0 24 24"><path d="M5 12h14"/></svg></bisel-part>{/if}{s.label}</bisel-button>
  <bisel-button id="shown" style:display={s.icon ? undefined : "none"}>Shown</bisel-button>

  <bisel-table id="table" label="Quotes" columns={s.columns} rows={s.rows}>
    {#each s.rows as row (row.id)}<bisel-part slot={`cell:state:${row.id}`}><bisel-button size="sm" class="cell" onclick={() => (row.state = "Seen")}>{row.state}</bisel-button></bisel-part>{/each}
  </bisel-table>
</main>

<style>
  .entry { letter-spacing: 0.01em; }
</style>
