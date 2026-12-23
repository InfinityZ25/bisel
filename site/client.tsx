import "./site.css";

import { createRoot, hydrateRoot } from "react-dom/client";

import { App } from "./app.js";
import { find, missing, prepare } from "./router.js";

const route = find(location.pathname) ?? missing;
const page = await prepare(route);
const root = document.getElementById("root")!;
const app = <App route={route} page={page} />;
// The built pages arrive rendered. The development server's don't.
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
document.documentElement.dataset.ready = "";
