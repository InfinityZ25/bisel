import { mount, flushSync } from "svelte";
import App from "./App.svelte";
mount(App, { target: document.getElementById("app") });
window.svelteFlush = flushSync;
window.ready = true;
