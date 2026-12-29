/* Says that something was done, at the foot of the glass. What shows it is fetched the first time there's anything to show. */
import type { toast } from "@bisel/react";

export const tell = (...said: Parameters<typeof toast>) => void import("./said.js").then(({ toast }) => toast(...said), () => {});
