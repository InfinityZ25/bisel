import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";

import { App, isCustomElement } from "./hydrate-vue-app.js";

const app = createSSRApp(App);
app.config.compilerOptions.isCustomElement = isCustomElement;
export const html = await renderToString(app);
