import { reactive } from "vue";
export const state = reactive({ extra: false, items: ["a", "b", "c"], count: 0, name: "Alder", foot: true });
export const App = {
  setup: () => ({ state }),
  template: `<main><bisel-card id="card" title="Quotes"><p v-if="state.extra" id="extra">Extra</p><ul><li v-for="item in state.items" :key="item">{{ item }}</li></ul><bisel-button v-for="item in state.items" :key="item" class="each" @click="state.count++">{{ item }}</bisel-button><p id="last">{{ state.count }}</p><bisel-part v-if="state.foot" slot="footer"><bisel-button id="foot" @click="state.count++">Foot</bisel-button></bisel-part></bisel-card><bisel-field label="Name"><bisel-input id="name" v-model="state.name"></bisel-input></bisel-field></main>`,
};
export const isCustomElement = (tag) => tag.startsWith("bisel-");
