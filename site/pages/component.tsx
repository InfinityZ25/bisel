import { Contents, Disclosure, Kbd, TextLink } from "@bisel/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ComponentType } from "react";
import { places } from "virtual:docs-index";

import { REPO } from "../app.js";
import { Calls } from "../parts/call.js";
import { Code, Said } from "../parts/code.js";
import { CopyPrompt } from "../parts/prompt.js";
import type { PageInfo } from "../plugins.js";
import { Link } from "../router.js";

const slug = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();

export function componentPage(demos: Record<string, ComponentType>, info: PageInfo): ComponentType {
  const { entry } = info;
  const entries = places.flatMap((each) => each.entries);
  const at = entries.findIndex((each) => each.slug === entry.slug);
  const [before, after] = [entries[at - 1], entries[at + 1]];
  return function ComponentPage() {
    return (
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_11rem]">
        <article className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h1 className="text-display font-semibold text-ink">{entry.name}</h1>
            <CopyPrompt id={entry.slug} about={entry.name} />
          </div>
          <p className="mt-1.5 max-w-xl text-title text-ink-2">{entry.about}</p>
          <p className="mt-3 font-mono text-small text-ink-3 wrap-anywhere">{`import { ${[...new Set([...entry.exports, ...info.calls.map(({ name }) => name)])].join(", ")} } from "@bisel/react";`}{info.sheets.map((line) => <span key={line} className="block">{line}</span>)}</p>
          {info.demos.map((demo) => {
            const Demo = demos[demo.name];
            return (
              <section key={demo.name} aria-labelledby={slug(demo.name)} className="mt-10">
                <h2 id={slug(demo.name)} className="text-title font-semibold text-ink">{demo.title}</h2>
                {demo.caption && <p className="mt-0.5 max-w-xl text-body text-ink-2"><Said>{demo.caption}</Said></p>}
                <div className="mt-3.5 overflow-clip rounded-well border border-line">
                  <div data-demo={demo.name} className="flex min-h-40 flex-wrap content-center items-center justify-center gap-3 bg-canvas p-5 text-body sm:p-8"><Demo /></div>
                  <div className="relative">
                    <Disclosure title={<span className="text-small text-ink-2">Code</span>} className="border-t border-line bg-surface [&>div]:p-0 [&>div]:border-t [&>div]:border-line [&>summary]:px-5"><Code snippet={demo} /></Disclosure>
                    <CopyPrompt quiet id={`${entry.slug}/${demo.name.toLowerCase()}`} about={demo.title} className="absolute end-2 top-0.5 h-9 items-center touch:h-11" />
                  </div>
                </div>
              </section>
            );
          })}
          {info.use && (
            <section aria-labelledby="when" className="mt-12">
              <h2 id="when" className="text-title font-semibold text-ink">When to use it</h2>
              <p className="mt-0.5 max-w-xl text-body text-ink-2"><Said>{info.use}</Said></p>
              {info.instead.length > 0 && (
                <dl className="mt-3 divide-y divide-line border-y border-line text-body">
                  {info.instead.map(({ when, name, slug }) => (
                    <div key={when + name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-2.5">
                      <dt className="min-w-0 text-ink-2">When <Said>{when}</Said></dt>
                      <dd className="font-medium text-ink">{slug ? <TextLink href={`/components/${slug}`}>{name}</TextLink> : name}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          )}
          {info.mistakes.length > 0 && (
            <section aria-labelledby="mistakes" className="mt-12">
              <h2 id="mistakes" className="text-title font-semibold text-ink">Easy to get wrong</h2>
              <ul className="mt-2 grid max-w-2xl list-disc gap-1.5 ps-5 text-body text-ink-2 marker:text-ink-3">{info.mistakes.map((mistake) => <li key={mistake}><Said>{mistake}</Said></li>)}</ul>
            </section>
          )}
          {info.know.length > 0 && (
            <section aria-labelledby="know" className="mt-12">
              <h2 id="know" className="text-title font-semibold text-ink">Good to know</h2>
              <ul className="mt-2 grid max-w-2xl list-disc gap-1.5 ps-5 text-body text-ink-2 marker:text-ink-3">{info.know.map((each) => <li key={each}><Said>{each}</Said></li>)}</ul>
            </section>
          )}
          {entry.keys && (
            <section aria-labelledby="keyboard" className="mt-12">
              <h2 id="keyboard" className="text-title font-semibold text-ink">Keyboard</h2>
              <dl className="mt-3 divide-y divide-line border-y border-line">
                {entry.keys.map(([keys, what]) => <div key={keys} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-2.5"><dt className="w-44"><Kbd className="px-1.5 text-ink-2">{keys}</Kbd></dt><dd className="text-body text-ink-2">{what}</dd></div>)}
              </dl>
            </section>
          )}
          {info.access && (
            <section aria-labelledby="everybody" className="mt-12">
              <h2 id="everybody" className="text-title font-semibold text-ink">For everybody</h2>
              <p className="mt-0.5 max-w-xl text-body text-ink-2"><Said>{info.access}</Said></p>
            </section>
          )}
          {info.api.length > 0 && (
            <section aria-labelledby="props" className="mt-12">
              <h2 id="props" className="text-title font-semibold text-ink">Props</h2>
              {info.api.map((component) => <Api key={component.name} {...component} />)}
            </section>
          )}
          {info.calls.length > 0 && (
            <section aria-labelledby="calls" className="mt-12">
              <h2 id="calls" className="text-title font-semibold text-ink">Calls</h2>
              <Calls calls={info.calls} />
            </section>
          )}
          <nav aria-label="Other components" className="mt-14 flex flex-wrap justify-between gap-3 border-t border-line pt-6 text-body font-medium">
            {before ? <Link href={`/components/${before.slug}`} className="focus-ring inline-flex items-center gap-2 rounded-item text-ink-2 hover:text-ink"><ArrowLeft aria-hidden className="size-4" />{before.name}</Link> : <span />}
            {after && <Link href={`/components/${after.slug}`} className="focus-ring inline-flex items-center gap-2 rounded-item text-ink-2 hover:text-ink">{after.name}<ArrowRight aria-hidden className="size-4" /></Link>}
          </nav>
        </article>
        <div className="hidden xl:block">
          <div className="sticky top-26">
            <div className="layered text-small">
              <Contents offset={64} items={[...info.demos.map((demo) => ({ id: slug(demo.name), label: demo.title.split(/[,:.]/)[0] })), ...(info.use ? [{ id: "when", label: "When to use it" }] : []), ...(entry.keys ? [{ id: "keyboard", label: "Keyboard" }] : []), ...(info.api.length ? [{ id: "props", label: "Props" }] : []), ...(info.calls.length ? [{ id: "calls", label: "Calls" }] : [])]} />
              <p className="mt-5"><TextLink href={`${REPO}/blob/main/site/demos/${entry.slug}.tsx`}>Edit these examples</TextLink></p>
            </div>
          </div>
        </div>
      </div>
    );
  };
}

function Api({ name, description, also, props, typed }: PageInfo["api"][number]) {
  return (
    <div className="mt-6">
      <h3 id={slug(name)} className="font-mono text-body font-semibold text-ink">{name}</h3>
      {description && <p className="mt-0.5 max-w-xl text-body text-ink-2"><Said>{description}</Said></p>}
      {props.length > 0 && (
        <dl className="mt-3 overflow-hidden rounded-card lifted">
          {props.map((prop) => (
            <div key={prop.name} className="grid gap-x-6 gap-y-1 border-b border-line px-5 py-3 last:border-0 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <dt className="font-mono text-small font-medium text-ink wrap-anywhere">{prop.name}{!prop.optional && <span className="ms-2 font-sans text-caption font-normal text-ink-3">needed</span>}</dt>
              <dd className="min-w-0">
                <code className="block font-mono text-caption text-accent-ink wrap-anywhere">{prop.type}{prop.initial && <span className="text-ink-3"> = {prop.initial}</span>}</code>
                {prop.description && <p className="mt-0.5 text-small text-ink-2"><Said>{prop.description}</Said></p>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {also && <p className="mt-2 text-small text-ink-3">{props.length ? "And " : "Takes "}{also}.</p>}
      {typed && <Disclosure title={<span className="text-small text-ink-2">The types they mention</span>} className="mt-3 overflow-clip rounded-card border border-line [&>div]:border-t [&>div]:border-line [&>div]:p-0 [&>summary]:px-5"><div className="code" dangerouslySetInnerHTML={{ __html: typed }} /></Disclosure>}
    </div>
  );
}
