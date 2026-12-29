import { CopyButton, cn } from "@bisel/react";
import type { ReactNode } from "react";

/** Highlighted at build time. The button has its own column, so it never covers the code. */
export function Code({ snippet, className }: { snippet: { code: string; html: string }; className?: string }) {
  return (
    <div className={cn("flex min-w-0 items-start", className)}>
      <div className="code min-w-0 flex-1" dangerouslySetInnerHTML={{ __html: snippet.html }} />
      <CopyButton value={snippet.code} label="Copy the code" size="sm" className="m-2" />
    </div>
  );
}

export function CodeCard({ snippet, title, className }: { snippet: { code: string; html: string }; title?: string; className?: string }) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-card lifted">
      {title && <figcaption className="border-b border-line px-5 py-2 text-small font-medium text-ink-2">{title}</figcaption>}
      <Code snippet={snippet} className={className} />
    </figure>
  );
}

/** A sentence with names of code in it, between backticks as they're written in the notes. */
export function Said({ children }: { children: string }): ReactNode {
  return children.split(/`([^`]+)`/).map((part, at) => (at % 2 ? <code key={at} className="font-mono text-[0.9em] text-ink wrap-anywhere">{part}</code> : part));
}
