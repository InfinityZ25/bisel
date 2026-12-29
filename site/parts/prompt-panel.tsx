import { Button, Skeleton } from "@bisel/react";
import { ArrowUpRight, Check, Copy, FileText } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { copy, textOf, useCopied } from "./prompt.js";

const base = import.meta.env.BASE_URL;
/** Where a prompt can be opened, with it written in and not sent. */
const agents = [
  { name: "Claude", open: (text: string) => `https://claude.ai/new?q=${text}` },
  { name: "ChatGPT", open: (text: string) => `https://chatgpt.com/?q=${text}` },
];
/** An address has an end. Past this, it says where to read it instead. */
const LONGEST = 6000;
/** As scripts/agents.ts counts them. */
const tokens = (text: string) => Math.ceil(text.length / 3.6 / 50) * 50;

const row = "focus-ring-inset flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-item px-2.5 text-start text-body text-ink-2 hover:bg-surface-3 hover:text-ink touch:h-11 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-ink-3";

export function PromptPanel({ read, page }: { read: () => Promise<string>; page: string }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, say] = useCopied();
  const [copiedPage, sayPage] = useCopied();
  useEffect(() => {
    let here = true;
    read().then((text) => here && setText(text), () => here && setFailed(true));
    return () => void (here = false);
    // It's the same prompt for as long as this is open.
  }, []);
  const encoded = text && encodeURIComponent(text);
  const sent = encoded && encoded.length > LONGEST ? encodeURIComponent(`Read ${location.origin}${base}${page} and help me use it in my project.\n\nWhat I want: ${text!.split("\n")[0]}`) : encoded;
  return (
    <div>
      <div className="p-2 pb-0">
        <div className="relative rounded-item border border-line bg-canvas">
          {text !== null ? (
            <pre tabIndex={0} data-prompt className="focus-ring-inset max-h-60 overflow-y-auto overscroll-contain rounded-item p-3 pb-6 font-mono text-caption whitespace-pre-wrap text-ink-2 wrap-anywhere">{text.trim()}</pre>
          ) : failed ? (
            <p className="p-3 text-small text-ink-2">It couldn’t be fetched. Check the connection and open this again.</p>
          ) : (
            <div className="h-60 p-3"><Skeleton lines={6} /></div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 px-1 py-2.5">
          <span className="text-caption text-ink-3 tabular-nums">{text && `About ${tokens(text).toLocaleString("en")} tokens`}</span>
          <Button size="sm" variant="primary" disabled={!text} icon={copied ? <Check aria-hidden /> : <Copy aria-hidden />} onClick={() => void copy(read()).then(say, () => {})}>{copied ? "Copied" : "Copy prompt"}</Button>
        </div>
      </div>
      <ul className="border-t border-line p-1">
        {agents.map(({ name, open }) => (
          <Row key={name}><a href={sent ? open(sent) : undefined} aria-disabled={!sent || undefined} target="_blank" rel="noreferrer" className={row}><ArrowUpRight aria-hidden /><span className="flex-1">Open in {name}</span></a></Row>
        ))}
        <Row><button type="button" className={row} onPointerEnter={() => void textOf(page).catch(() => {})} onClick={() => void copy(textOf(page)).then(sayPage, () => {})}>{copiedPage ? <Check aria-hidden className="icon-strong text-good!" /> : <Copy aria-hidden />}<span className="flex-1">{copiedPage ? "Copied" : "Copy this page as Markdown"}</span></button><span role="status" className="sr-only">{copiedPage ? "Copied" : ""}</span></Row>
        <Row><a href={base + page} target="_blank" className={row}><FileText aria-hidden /><span className="flex-1">See this page as Markdown</span></a></Row>
      </ul>
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => <li>{children}</li>;
