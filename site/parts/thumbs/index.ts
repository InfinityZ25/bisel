/* A small still of each component for the index. Live components wherever they can stand still; the floating ones are drawn open. A file for each group of the catalog. */
import type { ReactNode } from "react";
import { places } from "virtual:docs-index";

import { later } from "../later.js";

const files: Record<string, () => Promise<{ thumbs: Record<string, ReactNode> }>> = {
  actions: () => import("./actions.js"),
  forms: () => import("./forms.js"),
  content: () => import("./content.js"),
  charts: () => import("./charts.js"),
  instruments: () => import("./instruments.js"),
  feedback: () => import("./feedback.js"),
  light: () => import("./light.js"),
  depth: () => import("./depth.js"),
  motion: () => import("./motion.js"),
  overlays: () => import("./overlays.js"),
  layout: () => import("./layout.js"),
};

export const thumbs = Object.fromEntries(places.flatMap(({ group, entries }) => entries.map(({ slug }) => [slug, later(() => files[group.toLowerCase()]().then((file) => () => file.thumbs[slug]))])));
