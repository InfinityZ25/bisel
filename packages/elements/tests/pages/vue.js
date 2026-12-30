import { createApp, h, nextTick, reactive, render } from "vue";

const state = reactive({
  body: true, extra: false, footer: true, second: false, icon: true, title: "Quotes",
  items: ["a", "b", "c", "d"], entries: ["Rename", "Duplicate", "Share"], open: false, note: false, more: true, saving: false,
  name: "Alder", on: false, amount: 30, log: [], label: "Save", error: "",
  rows: [{ id: 1, name: "Alder table", state: "Open" }, { id: 2, name: "Birch shelf", state: "Sent" }, { id: 3, name: "Cedar box", state: "Paid" }],
  columns: [{ id: "name", header: "Quote" }, { id: "state", header: "State" }],
  mixed: true, wrapped: true,
});

const Row = {
  props: ["name"],
  data: () => ({ count: 0 }),
  template: `<li class="row" :data-row="name"><input class="typed"><bisel-button size="sm" @click="count++">{{ name }} {{ count }}</bisel-button></li>`,
};

const app = createApp({
  components: { Row },
  setup: () => ({ state }),
  template: `
  <main>
    <h1>Vue</h1>
    <bisel-card id="card" :title="state.title">
      <p v-if="state.body" id="body">Body</p>
      <p v-if="state.extra" id="extra">Extra</p>
      <template v-if="state.second"><p class="pair">One</p><p class="pair">Two</p></template>
      <ul id="list"><Row v-for="item in state.items" :key="item" :name="item" /></ul>
      <Row v-for="item in state.items" :key="item" :name="'direct-' + item" />
      <p id="last">Last</p>
      <bisel-part slot="footer" v-if="state.footer">
        <bisel-button id="foot" @click="state.log.push('foot')">Foot</bisel-button>
        <template v-if="state.second"><bisel-button class="foot-pair">F1</bisel-button><bisel-button class="foot-pair">F2</bisel-button></template>
      </bisel-part>
    </bisel-card>

    <bisel-card id="slotted" title="Slot attributes">
      <p>Body</p>
      <template v-if="state.mixed"><p class="mixed">Mixed</p><bisel-button slot="footer" class="mixed">Mixed foot</bisel-button></template>
      <p id="after">After</p>
      <bisel-button v-if="state.extra" slot="footer" id="alone">Alone</bisel-button>
    </bisel-card>

    <bisel-menu id="menu" label="Actions" align="start">
      <bisel-menu-item v-if="state.more" id="first" @select="state.log.push('first')">First</bisel-menu-item>
      <bisel-menu-item v-for="entry in state.entries" :key="entry" class="entry" @select="state.log.push(entry)">{{ entry }}</bisel-menu-item>
      <bisel-submenu label="Move to"><bisel-menu-item v-for="entry in state.entries" :key="entry" @select="state.log.push('to ' + entry)">To {{ entry }}</bisel-menu-item></bisel-submenu>
    </bisel-menu>

    <bisel-button id="open" @click="state.open = true">Open</bisel-button>
    <bisel-dialog id="dialog" title="Rename" :open="state.open" @close="state.open = false">
      <bisel-field label="Name" hint="Seen by everyone" :error="state.error || undefined"><bisel-input id="inside" v-model="state.name"></bisel-input></bisel-field>
      <p v-if="state.note" id="note">A note</p>
      <ol><li v-for="item in state.items" :key="item" class="dialog-item">{{ item }}</li></ol>
      <bisel-part slot="actions">
        <bisel-button v-if="state.more" id="more" @click="state.note = !state.note">Note</bisel-button>
        <bisel-button id="ok" variant="primary" :loading="state.saving" @click="state.log.push('ok')">{{ state.label }}</bisel-button>
      </bisel-part>
    </bisel-dialog>

    <form id="form">
      <bisel-field label="Client" name="client"><bisel-input id="client" v-model="state.name" required></bisel-input></bisel-field>
      <bisel-switch id="switch" name="news" label="News" type="checkbox" v-model="state.on"></bisel-switch>
      <bisel-switch id="switch2" label="The same" :checked="state.on" @checked-change="state.on = $event.detail"></bisel-switch>
      <bisel-slider id="slider" aria-label="Amount" :value="state.amount" @value-change="state.amount = $event.detail"></bisel-slider>
    </form>
    <p id="said">{{ state.name }} {{ state.on }} {{ state.amount }}</p>

    <bisel-button id="icons"><bisel-part slot="icon" v-if="state.icon"><svg class="mark" viewBox="0 0 24 24"><path d="M5 12h14"/></svg></bisel-part>{{ state.label }}</bisel-button>
    <bisel-button id="shown" v-show="state.icon">Shown</bisel-button>

    <bisel-table id="table" label="Quotes" :columns.prop="state.columns" :rows.prop="state.rows">
      <bisel-part v-for="row in state.rows" :key="row.id" :slot="'cell:state:' + row.id"><bisel-button size="sm" class="cell" @click="row.state = 'Seen'">{{ row.state }}</bisel-button></bisel-part>
    </bisel-table>
  </main>`,
});
app.config.compilerOptions.isCustomElement = (tag) => tag.startsWith("bisel-");
app.config.warnHandler = (message) => console.warn(`vue: ${message}`);
app.mount("#app");
Object.assign(window, { state, nextTick, app, vueRender: render, vueH: h });
window.ready = true;
