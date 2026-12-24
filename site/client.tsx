import "./site.css";

import { createRoot, hydrateRoot } from "react-dom/client";

import { App } from "./app.js";
import { FIRST, getLocale } from "./locale.js";
import { find, missing, prepare } from "./router.js";

const route = find(location.pathname) ?? missing;
const root = document.getElementById("root")!;
// The built pages arrive rendered, in English. The development server's don't.
const page = await prepare(route, Boolean(root.firstElementChild) && getLocale() === FIRST);
const app = <App route={route} page={page} />;
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
document.documentElement.dataset.ready = "";
