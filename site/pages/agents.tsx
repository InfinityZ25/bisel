import { Facts, Tabs, TextLink, cn } from "@bisel/react";
import made from "virtual:agents";

import { REPO } from "../app.js";
import { CodeCard } from "../parts/code.js";
import { CopyPrompt } from "../parts/prompt.js";
import { Section, Title } from "../parts/prose.js";
import { TwoReaders } from "../parts/two-readers.js";

const pictures = import.meta.glob<string>("../prompts/made/*.webp", { eager: true, query: "?url", import: "default" });
const base = import.meta.env.BASE_URL;
const about = (count: number) => `about ${(Math.round(count / 100) * 100).toLocaleString("en")} tokens`;
/** A file and not a page of the site, so the browser fetches it. */
const File = ({ name }: { name: string }) => <a href={base + name} className="focus-ring rounded-mark font-mono text-[0.9em] text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current">/{name}</a>;

export function Agents() {
  return (
    <article className="max-w-3xl">
      <Title name="With your agent">Every page here has two readers. You see the component. Your agent reads the same thing as text: the least that works, every prop, and what usually goes wrong.</Title>
      <TwoReaders />

      <div className="mt-14">
        <Section id="setup" title="Set it up" prompt={<CopyPrompt id="start" about="Set Bisel up in your project" />}>
          <p>Paste this in your agent, inside your project. It installs Bisel, adds the styles for the way you work, and leaves a note for the next time. That’s all there is to it; the rest of this page is for doing it by hand.</p>
        </Section>
        <Section id="note" title="A note in your project" figure={<CodeCard title="AGENTS.md, or CLAUDE.md" snippet={made.note} className="max-h-96 overflow-y-auto" />}>
          <p>It’s read at the start of every session, so it’s short: where the pages are, and ten rules that stop the usual mistakes. The pages come with the package, for the version you have, and need no network.</p>
        </Section>
        <Section id="skill" title="A skill" figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><CodeCard title="From the package you have" snippet={made.skill} /><CodeCard title="Or from here, before you have it" snippet={made.download} /></div>}>
          <p>For agents that take skills. It’s only read when there’s an interface to build, and says how to go about it: find the part, read its page, start from an example, look at the result, and check it.</p>
        </Section>
        <Section id="editors" title="Rules for your editor" figure={<Tabs label="Editor" defaultValue="cursor" items={made.editors.map(({ id, name, path, code }) => ({ value: id, label: name, content: <CodeCard title={`Writes ${path}`} snippet={code} /> }))} />}>
          <p>The same note, where each of these looks for it, for the files where it matters.</p>
        </Section>
      </div>

      <section aria-labelledby="make" className="mt-16">
        <h2 id="make" className="text-heading font-semibold text-ink">Prompts that make something whole</h2>
        <p className="mt-2 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-2">An agent has followed each, in a project with nothing but the package. The picture is what came out, and what it got wrong at first is in the prompt now.</p>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2">
          {made.makes.map(({ id, name, about: what }, at) => {
            const [light, dark] = ["light", "dark"].map((mode) => pictures[`../prompts/made/${id}-${mode}.webp`]);
            // An odd one out has the row to itself.
            const wide = at === 0 && made.makes.length % 2 === 1;
            return (
              <li key={id} className={cn("flex min-w-0 flex-col overflow-clip rounded-card edge lifted", wide && "sm:col-span-2")}>
                {light && (
                  <div className={cn("relative overflow-hidden border-b border-line bg-canvas", wide ? "aspect-[2/1]" : "aspect-[16/10]")}>
                    <img src={light} alt={`What came out: ${name.toLowerCase()}`} loading="lazy" decoding="async" width={1280} height={800} className="only-light absolute inset-0 size-full object-cover object-top" />
                    <img src={dark} alt={`What came out: ${name.toLowerCase()}`} loading="lazy" decoding="async" width={1280} height={800} className="only-dark absolute inset-0 size-full object-cover object-top" />
                  </div>
                )}
                <div className="flex flex-1 flex-col px-5 pt-4 pb-3">
                  <h3 className="text-title font-semibold text-ink">{name}</h3>
                  <p className="mt-0.5 flex-1 text-body text-pretty text-ink-2">{what}</p>
                  <div className="-mx-2.5 mt-2 flex items-center justify-between gap-3">
                    <CopyPrompt quiet id={`make/${id}`} about={name} />
                    {light && <TextLink href={`${REPO}/blob/main/site/prompts/made/${id}.tsx`} className="me-2.5 text-small">What it wrote</TextLink>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-16">
        <Section id="files" title="Everything it can read" figure={
          <Facts items={[
            { label: <File name="llms.txt" />, value: `What there is, by what you want to do, and ten rules. Start here: ${about(made.sizes.index)}` },
            { label: <File name="components/button.md" />, value: `Any page, with .md at the end. A component is ${about(made.sizes.page)}, more or less` },
            { label: <File name="docs/names.md" />, value: "What other libraries call things, for an agent that has read more of theirs" },
            { label: <File name="llms-full.txt" />, value: `All of it in one file: ${about(made.sizes.full)}` },
            { label: <File name="bisel.json" />, value: "Every component and prop as data, for tools" },
          ]} />
        }>
          <p>All made from the source each time this site is built, so none of it can be behind. The same pages are in the package, in <code>node_modules/@bisel/react/dist/docs</code>, and every type has an example in its comment.</p>
        </Section>
        <Section id="everywhere" title="And on every page">
          <p><strong>Copy prompt</strong> beside a component, an example, a sample or an effect gives your agent that thing: the code to start from, the props that matter there, what goes wrong most, and how to tell it’s done. The arrow shows what it says first, and opens it in Claude or in ChatGPT, written in and not sent. On the <TextLink href="/themes">Themes page</TextLink> it has your theme in it.</p>
        </Section>
      </div>
    </article>
  );
}
