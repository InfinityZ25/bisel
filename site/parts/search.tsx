import { CommandPalette } from "@bisel/react";

import { url, useGo } from "../router.js";
import { everything } from "./everything.js";

/** Every page, by name. */
export function SearchPages({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const go = useGo();
  const pages = everything.map(({ path, name, ...page }) => ({ ...page, id: path, label: name, onSelect: () => go(url(path)) }));
  return <CommandPalette hotkey={false} open={open} onOpenChange={onOpenChange} commands={pages} placeholder="Search components and guides" />;
}
