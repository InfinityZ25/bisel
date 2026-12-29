import { fold } from "@bisel/react";
import { useEffect, useRef } from "react";

import { finder } from "../../src/lib/names.js";
import { Link } from "../router.js";
import { everything, type Findable } from "./everything.js";

/** Its name begins with what was typed, or a word of it does, or it's somewhere in it, or only in what else it's known by. */
const rank = (page: Findable, typed: string) => {
  const at = ` ${fold(page.name)}`.indexOf(` ${typed}`);
  return at === 0 ? 0 : at > 0 ? 1 : fold(page.name).includes(typed) ? 2 : 3;
};

/** What answers to what's typed, the nearest first. Enter goes to that one. */
export function Found({ text, onChoose }: { text: string; onChoose: (path: string) => void }) {
  const typed = fold(text);
  const pages = everything.filter(finder(text, (page) => `${page.name} ${page.detail ?? ""} ${page.group} ${page.keywords ?? ""}`)).sort((a, b) => rank(a, typed) - rank(b, typed));
  const list = useRef<HTMLUListElement>(null);
  // Something else was asked: from the first again.
  useEffect(() => void list.current?.scrollTo(0, 0), [typed]);
  return (
    <>
      <p role="status" className="sr-only">{pages.length === 1 ? "One page" : `${pages.length || "No"} pages`}</p>
      {pages.length ? (
        <ul ref={list} aria-label="Pages found" className="fade-y h-full overflow-y-auto overscroll-contain px-3 pb-3">
          {pages.map((page, index) => (
            <li key={page.path}>
              <Link href={page.path} onClick={() => onChoose(page.path)} data-first={!index || undefined} className="focus-ring-inset flex h-10 items-center gap-3 rounded-item px-2.5 text-body text-ink data-first:bg-surface-3 hover:bg-surface-3 not-in-data-held:active:bg-surface-3 touch:h-12">
                <span className="shrink-0 truncate">{page.name}</span>
                <span className="min-w-0 flex-1 truncate text-end text-small text-ink-3">{page.group === "Samples" ? page.detail : page.group}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-6 py-10 text-center">
          <p className="text-body font-medium text-ink">Nothing is called that</p>
          <p className="mt-0.5 text-small text-pretty text-ink-3">Try what it does, or the name you’d import.</p>
        </div>
      )}
    </>
  );
}
