import { renderToString } from "react-dom/server";

import { appearanceScript } from "bisel";

import { App } from "./app.js";
import { entries } from "./catalog.js";
import { missing, prepare, routes } from "./router.js";
import { earlyScript } from "./theme.js";

export const early = appearanceScript + earlyScript;
export const paths = routes.map((route) => route.path);
export const known = routes.filter((route) => !route.canonical || route.canonical === route.path).map((route) => route.path);

export async function render(path: string) {
  const route = routes.find((each) => each.path === path) ?? missing;
  const page = await prepare(route);
  return { html: renderToString(<App route={route} page={page} />), title: route.title, about: route.about ?? entries.find((entry) => `/components/${entry.slug}` === route.path)!.about, canonical: route.canonical ?? path };
}
