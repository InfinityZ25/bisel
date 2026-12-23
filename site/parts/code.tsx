import { CopyButton, cn } from "bisel";

/** Highlighted at build time. The button has its own column, so it never covers the code. */
export function Code({ snippet, className }: { snippet: { code: string; html: string }; className?: string }) {
  return (
    <div className={cn("flex min-w-0 items-start", className)}>
      <div className="code min-w-0 flex-1" dangerouslySetInnerHTML={{ __html: snippet.html }} />
      <CopyButton value={snippet.code} label="Copy the code" size="sm" className="m-2" />
    </div>
  );
}

export function CodeCard({ snippet, title }: { snippet: { code: string; html: string }; title?: string }) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-card lifted">
      {title && <figcaption className="border-b border-line px-5 py-2 text-small font-medium text-ink-2">{title}</figcaption>}
      <Code snippet={snippet} />
    </figure>
  );
}
