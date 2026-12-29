import { cn } from "@bisel/react";

import { Link } from "../router.js";
import type { Page } from "./pages.js";

/** A page in a list of them. Under a finger it's as high as a finger needs, and it answers as it's touched. */
export function PageLink({ page: { path, name }, here, start, onClick }: { page: Page; here: boolean; /** Where the focus begins, in something that opens. */ start?: boolean; onClick?: () => void }) {
  return (
    <Link
      href={path}
      aria-current={here ? "page" : undefined}
      data-autofocus={start || undefined}
      onClick={onClick}
      className={cn("focus-ring-inset flex h-8 items-center rounded-item px-2.5 text-body transition-colors touch:h-11", here ? "font-medium text-ink not-in-data-thumb:raised" : "text-ink-2 hover:bg-surface-3 hover:text-ink not-in-data-held:active:bg-surface-3 active:text-ink")}
    >
      {name}
    </Link>
  );
}
