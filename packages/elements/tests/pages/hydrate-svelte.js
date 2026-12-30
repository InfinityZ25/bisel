import { hydrate } from "svelte";
import App from "./Hydrate.svelte";
hydrate(App, { target: document.getElementById("app") });
window.ready = true;
