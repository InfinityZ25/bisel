/* toast(), for a page: what it says may be an element of the page's, and it's shown by a <bisel-toaster>. */
import { toast as say } from "@bisel/react/components/toast.js";

import { inBrowser } from "./browser.js";
import { drawable } from "./drawable.js";

type Says = (...args: unknown[]) => unknown;
const { dismiss, ...ways } = say;

/** Said into an empty room, it would only seem not to work. */
const SOON_MS = 1500;
let looked = false;
function look() {
  if (looked || !inBrowser) return;
  looked = true;
  setTimeout(() => {
    if (!document.querySelector("bisel-toaster")) console.warn("Bisel: toast() was called and there's no <bisel-toaster> on the page to show it. Put one at the end of the body, once.");
  }, SOON_MS);
}

const shown = (how: Says): Says => (...args) => {
  look();
  return how(...args.map((each) => drawable(each)));
};
export const toast = Object.assign(shown(say as Says), { dismiss }, Object.fromEntries(Object.entries(ways as unknown as Record<string, Says>).map(([name, way]) => [name, shown(way)])));
