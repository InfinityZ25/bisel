import { createSSRApp } from "vue";
import { App, isCustomElement, state } from "./hydrate-vue-app.js";
const app = createSSRApp(App);
app.config.compilerOptions.isCustomElement = isCustomElement;
app.config.warnHandler = (message) => console.warn(`vue: ${message}`);
app.mount("#app");
window.state = state;
window.ready = true;
