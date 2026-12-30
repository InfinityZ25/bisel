import { render } from "svelte/server";

import App from "./Hydrate.svelte";

export const html = render(App).body;
