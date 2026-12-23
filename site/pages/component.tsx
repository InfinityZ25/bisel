import { Disclosure, Kbd, TextLink, cn } from "bisel";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ComponentType } from "react";

import { REPO } from "../app.js";
import { entries, type Entry } from "../catalog.js";
import { Code } from "../parts/code.js";
import type { ApiInfo, DemoInfo } from "../plugins.js";
import { Link } from "../router.js";

const slug = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();

export function componentPage(entry: Entry, demos: Record<string, ComponentType>, info: { demos: DemoInfo[]; api: ApiInfo[] }): ComponentType {
  const at = entries.indexOf(entry);
  const [before, after] = [entries[at - 1], entries[at + 1]];
  return function ComponentPage() {
    return (
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_11rem]">
        <article className="min-w-0">
          <h1 className="text-display font-semibold text-ink">{entry.name}</h1>
          <p className="mt-1.5 max-w-xl text-title text-ink-2">{entry.about}</p>
          <p className="mt-3 font-mono text-small text-ink-3 wrap-anywhere">{`import { ${entry.exports.join(", ")} } from "bisel";`}</p>
          {info.demos.map((demo) => {
            const Demo = demos[demo.name];
            return (
              <section key={demo.name} aria-labelledby={slug(demo.name)} className="mt-10">
                <h2 id={slug(demo.name)} className="text-title font-semibold text-ink">{demo.title}</h2>
                {demo.caption && <p className="mt-0.5 max-w-xl text-body text-ink-2">{demo.caption}</p>}
                <div className="mt-3.5 overflow-clip rounded-well border border-line">
                  <div data-demo={demo.name} className="flex min-h-40 flex-wrap content-center items-center justify-center gap-3 bg-canvas p-5 text-body sm:p-8"><Demo /></div>
                  <Disclosure title={<span className="text-small text-ink-2">Code</span>} className="border-t border-line bg-surface [&>div]:p-0 [&>div]:border-t [&>div]:border-line [&>summary]:px-5"><Code snippet={demo} /></Disclosure>
                </div>
              </section>
            );
          })}
          {entry.keys && (
            <section aria-labelledby="keyboard" className="mt-12">
              <h2 id="keyboard" className="text-title font-semibold text-ink">Keyboard</h2>
              <dl className="mt-3 divide-y divide-line border-y border-line">
                {entry.keys.map(([keys, what]) => <div key={keys} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-2.5"><dt className="w-44"><Kbd className="px-1.5 text-ink-2">{keys}</Kbd></dt><dd className="text-body text-ink-2">{what}</dd></div>)}
              </dl>
            </section>
          )}
          <section aria-labelledby="props" className="mt-12">
            <h2 id="props" className="text-title font-semibold text-ink">Props</h2>
            {info.api.map((component) => <Api key={component.name} {...component} />)}
          </section>
          <nav aria-label="Other components" className="mt-14 flex flex-wrap justify-between gap-3 border-t border-line pt-6 text-body font-medium">
            {before ? <Link href={`/components/${before.slug}`} className="focus-ring inline-flex items-center gap-2 rounded-item text-ink-2 hover:text-ink"><ArrowLeft aria-hidden className="size-4" />{before.name}</Link> : <span />}
            {after && <Link href={`/components/${after.slug}`} className="focus-ring inline-flex items-center gap-2 rounded-item text-ink-2 hover:text-ink">{after.name}<ArrowRight aria-hidden className="size-4" /></Link>}
          </nav>
        </article>
        <div className="hidden xl:block">
          <nav aria-label="On this page" className="sticky top-26 text-small">
            <p className="pb-1.5 font-medium text-ink">On this page</p>
            <ul className="space-y-1.5 text-ink-3">
              {[...info.demos.map((demo) => [slug(demo.name), demo.title.split(/[,:.]/)[0]]), ...(entry.keys ? [["keyboard", "Keyboard"]] : []), ["props", "Props"]].map(([id, title]) => <li key={id}><a href={`#${id}`} className="focus-ring line-clamp-1 rounded-mark hover:text-ink">{title}</a></li>)}
            </ul>
            <p className="mt-5"><TextLink href={`${REPO}/blob/main/site/demos/${entry.slug}.tsx`}>Edit these examples</TextLink></p>
          </nav>
        </div>
      </div>
    );
  };
}

function Api({ name, description, also, props }: ApiInfo) {
  return (
    <div className="mt-6">
      <h3 id={slug(name)} className="font-mono text-body font-semibold text-ink">{name}</h3>
      {description && <p className="mt-0.5 max-w-xl text-body text-ink-2">{description}</p>}
      {props.length > 0 && (
        <dl className="mt-3 overflow-hidden rounded-card lifted">
          {props.map((prop) => (
            <div key={prop.name} className="grid gap-x-6 gap-y-1 border-b border-line px-5 py-3 last:border-0 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <dt className="font-mono text-small font-medium text-ink wrap-anywhere">{prop.name}{!prop.optional && <span className="ms-2 font-sans text-caption font-normal text-ink-3">needed</span>}</dt>
              <dd className="min-w-0">
                <code className={cn("block font-mono text-caption text-accent-ink wrap-anywhere")}>{prop.type}</code>
                {prop.description && <p className="mt-0.5 text-small text-ink-2">{prop.description}</p>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {also && <p className="mt-2 text-small text-ink-3">{props.length ? "And " : "Takes "}{also}.</p>}
    </div>
  );
}
