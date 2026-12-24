import { CommandPalette } from "bisel";

import { catalog } from "../catalog.js";
import { guides } from "../guides.js";
import { url, useGo } from "../router.js";
import { samples } from "../samples.js";

/** Every page, by name. */
export function SearchPages({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const go = useGo();
  const pages = [
    ...guides.map((guide) => ({ id: guide.path, label: guide.name, group: "Guides", onSelect: () => go(url(guide.path)) })),
    { id: "themes", label: "Themes", group: "Guides", keywords: "colour wheel harmony share code random dark background edge", onSelect: () => go(url("/themes")) },
    ...samples.map((sample) => ({ id: `sample-${sample.slug}`, label: sample.name, group: "Samples", detail: sample.kind, onSelect: () => go(url(`/samples/${sample.slug}`)) })),
    ...catalog.flatMap(({ group, entries }) => entries.map((entry) => ({ id: entry.slug, label: entry.name, group, keywords: entry.exports.join(" "), detail: entry.exports.slice(0, 3).join(", "), onSelect: () => go(url(`/components/${entry.slug}`)) }))),
  ];
  return <CommandPalette hotkey={false} open={open} onOpenChange={onOpenChange} commands={pages} placeholder="Search components and guides" />;
}
