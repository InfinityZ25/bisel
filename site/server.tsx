import { renderToString } from "react-dom/server";

import { appearanceScript } from "@bisel/react";

import { abouts } from "./abouts.js";
import { App } from "./app.js";
import { entries } from "./catalog.js";
import { missing, prepare, routes } from "./router.js";
import { samples } from "./samples.js";
import { earlyScript } from "./theme.js";

export const early = appearanceScript + earlyScript;
export const paths = routes.map((route) => route.path);
export const known = routes.filter((route) => !route.canonical || route.canonical === route.path).map((route) => route.path);

/** What the page at this address says it is. */
const says: Record<string, string> = {
  ...Object.fromEntries(entries.map(({ slug, about }) => [`/components/${slug}`, about])),
  ...Object.fromEntries(samples.map(({ slug, about }) => [`/samples/${slug}`, about])),
  ...abouts,
};

export async function render(path: string) {
  const route = routes.find((each) => each.path === path) ?? missing;
  const page = await prepare(route);
  const canonical = route.canonical ?? path;
  const about = says[canonical] ?? says[route.path];
  if (!about) throw new Error(`${path} doesn't say what it is: that goes in site/abouts.ts`);
  return { html: renderToString(<App route={route} page={page} />), title: route.title, about, canonical };
}
