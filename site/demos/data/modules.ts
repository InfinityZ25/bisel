import type { WebLink, WebNode } from "@bisel/react";

import { once, seeded } from "./random.js";

/* The files of an app nobody wrote, and which of them uses which. Six parts that keep to themselves, but for the few files everybody leans on, and one that shouldn't. */

export const PARTS = ["Screens", "Orders", "Stock", "Accounts", "Search", "Shared"];
const WORDS = ["list", "form", "table", "card", "state", "rules", "sync", "store", "api", "types", "format", "guard", "queue", "price", "label", "filter", "import", "export", "audit", "draft"];
export const modules = once(() => {
  const random = seeded(2027);
  const pick = (many: number) => Math.floor(random() * many);
  const nodes: WebNode[] = [];
  const parts = PARTS.map((part, kind) => Array.from({ length: [130, 120, 105, 95, 80, 70][kind] }, (_, index) => {
    const id = `${part.toLowerCase()}/${WORDS[index % WORDS.length]}${index < WORDS.length ? "" : `-${Math.floor(index / WORDS.length) + 1}`}`;
    nodes.push({ id, kind });
    return id;
  }));
  const links: WebLink[] = [];
  const use = (from: string, to: string) => from !== to && links.push({ from, to });
  parts.forEach((files, part) => files.forEach((file, index) => {
    // Whoever is leant on already is leant on more.
    const many = 1 + pick(3);
    if (index) for (let each = 0; each < many; each += 1) use(file, files[Math.floor(index * random() ** 2.4)]);
    if (part < 5 && random() < 0.2) use(file, parts[5][Math.floor(70 * random() ** 3)]);
    if (part === 0 && random() < 0.16) use(file, parts[1 + pick(4)][pick(6)]);
  }));
  // The one that shouldn't: accounting reaches straight into the stock.
  for (const to of [3, 9, 14, 22, 31, 40, 52]) use("accounts/audit", parts[2][to]);
  return { nodes, links };
});
