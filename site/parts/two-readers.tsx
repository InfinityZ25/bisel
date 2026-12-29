import { Card, Compare, Switch } from "@bisel/react";
import type { ReactNode } from "react";

const code = `<Switch
  end
  label="Tell the client"
  description="When it’s ready"
  defaultChecked
/>`;
const props: [name: string, type: string, what: string][] = [["label", "ReactNode", "The words are part of the target."], ["end", "boolean", "The switch at the end of its row."], ["description", "ReactNode", "A line under it."]];
const wrong = "A Save button under a list of switches. Save each as it changes.";

/** What fits in half a phone. */
const short = `<Switch
  end
  label="Tell
    the client"
  defaultChecked
/>`;

/** The same things in the same places on both sides, so that each turns into the other as the edge goes over it. */
const Page = ({ className, name, about, shown, heading, listed, missed }: { className: string } & Record<"name" | "about" | "shown" | "heading" | "listed" | "missed", ReactNode>) => (
  <div inert className={`grid size-full content-center gap-x-12 px-6 pb-8 sm:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] sm:px-10 ${className}`}>
    <div className="grid grid-rows-[2.75rem_2.5rem_11rem]"><div className="self-center">{name}</div><div>{about}</div><div className="flex items-center">{shown}</div></div>
    <div className="grid grid-rows-[2.75rem_9rem_4.5rem] max-sm:hidden"><div className="self-center">{heading}</div><div>{listed}</div><div>{missed}</div></div>
  </div>
);

/** A page as a person sees it, and as an agent does. */
export function TwoReaders() {
  return (
    <Compare
      label="A page as you see it, and as your agent reads it"
      beforeLabel="You"
      afterLabel="Your agent"
      defaultValue={53}
      className="h-92 w-full border border-line [&_.bisel-compare-label]:bg-black/65"
      before={
        <Page
          className="bg-canvas"
          name={<p className="text-display font-semibold text-ink">Switch</p>}
          about={<p className="text-title text-ink-2">On or off, at once.</p>}
          shown={<Card className="w-full max-w-84"><Switch end label="Tell the client" description="When it’s ready" defaultChecked /></Card>}
          heading={<p className="text-title font-semibold text-ink">Props</p>}
          listed={<ul className="grid gap-3">{props.map(([name, , what]) => <li key={name}><p className="font-mono text-small font-medium text-ink">{name}</p><p className="text-small text-ink-2">{what}</p></li>)}</ul>}
          missed={<p className="border-t border-line pt-3 text-small text-ink-2">{wrong}</p>}
        />
      }
      after={
        <Page
          className="bg-inverse font-mono text-caption text-inverse-ink-2 max-sm:ps-[calc(53%+1.625rem)] max-sm:pe-2"
          name={<p className="text-inverse-ink"># Switch</p>}
          about={<p>&gt; On or off, at once.</p>}
          shown={<><pre className="font-mono text-inverse-good max-sm:hidden">{code}</pre><pre className="font-mono text-inverse-good sm:hidden">{short}</pre></>}
          heading={<p className="text-inverse-ink">## Props</p>}
          listed={<ul className="grid gap-3">{props.map(([name, type, what]) => <li key={name}>- <span className="text-inverse-ink">`{name}?: {type}`</span><br />{what}</li>)}</ul>}
          missed={<p className="border-t border-inverse-line pt-3">- {wrong}</p>}
        />
      }
    />
  );
}
