/* One thing from Bisel, alone on the page's colour. What it is comes with the address: ?of=button/Variants&locale=es&disabled=1 */
import "virtual:measure-styles";

import * as Bisel from "@bisel/react";
import { isValidElement, type ComponentType, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { subjects } from "virtual:measure-subjects";

const { BiselProvider, Toaster } = Bisel;
const asked = new URLSearchParams(location.search);
const [file, example] = (asked.get("of") ?? "").split("/");
const locale = asked.get("locale") ?? "en-US";
document.documentElement.lang = locale;

/* So the one who reads the page can tell a Button from a button. */
const names = new Map<unknown, string>();
for (const [name, each] of Object.entries(Bisel)) if (/^[A-Z]/.test(name) && (typeof each === "function" || typeof each === "object")) names.set(each, name);

const found = await subjects[file]?.();
const shown = found && (example ? found[example] : (found.default ?? Object.values(found).find((each) => typeof each === "function" || isValidElement(each))));
const Shown = shown as ComponentType;
const what: ReactNode = isValidElement(shown) ? shown : typeof shown === "function" ? <Shown /> : null;

Object.assign(window, { bench: { names, trouble: what ? null : `There's nothing called ${asked.get("of")}.` } });

/* The same place an example has on the site, without what's round it there. There's room above for whatever opens upwards. */
createRoot(document.getElementById("root")!, { onUncaughtError: (error) => ((window as unknown as { bench: { trouble: string } }).bench.trouble = String(error)) }).render(
  <BiselProvider locale={locale}>
    <fieldset disabled={asked.has("disabled")} className="contents">
      <main data-stage className="flex flex-wrap content-center items-center justify-center gap-3 px-5 pt-40 pb-8 text-body sm:px-8">{what}</main>
    </fieldset>
    <Toaster />
  </BiselProvider>,
);
