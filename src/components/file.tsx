"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { isOff } from "../lib/events.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { File, FileArchive, FileImage, FileSpreadsheet, FileText, FileVideo, Upload, X } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { formatBytes } from "../lib/numbers.js";
import { useMergedRefs } from "../lib/refs.js";

import { IconButton } from "./button.js";
import { useField, useFormReset } from "./field.js";
import { AutoSize, Rearrange, Reveal, Swap } from "./motion.js";
import { useSettings, useWords } from "./provider.js";
import { Ticker } from "./ticker.js";

/** Splits before the extension, so what tells files apart is never the part cut off. */
function halves(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 && name.length - dot <= 6 ? name.slice(dot) : "";
  const stem = extension ? name.slice(0, dot) : name;
  const kept = stem.length > 12 ? 6 : stem.length > 6 ? 3 : 0;
  const cut = stem.length - kept;
  return [stem.slice(0, cut), stem.slice(cut) + extension];
}

/** A file's name in one line. Too long, it loses its middle and keeps its end: "Alder table, final dra…ised.pdf". */
export function FileName({ name, className, ...props }: Omit<ComponentProps<"span">, "children"> & { name: string }) {
  const [start, end] = halves(name);
  return (
    <span title={name} className={cn("flex min-w-0", className)} {...props}>
      {/* The two halves stay in the name's own order, whichever way the page reads. */}
      <span dir="auto" className="flex min-w-0">
        <span className="truncate whitespace-pre">{start}</span>
        <span className="shrink-0 whitespace-pre">{end}</span>
      </span>
    </span>
  );
}

const kinds: [RegExp, typeof File, string][] = [
  [/\.(pdf|docx?|odt|txt|md|rtf)$/i, FileText, "text-bad"],
  [/\.(xlsx?|csv|ods|numbers)$/i, FileSpreadsheet, "text-good"],
  [/\.(png|jpe?g|gif|webp|avif|heic|svg)$/i, FileImage, "text-accent-ink"],
  [/\.(mp4|mov|webm|mkv)$/i, FileVideo, "text-accent-ink"],
  [/\.(zip|gz|rar|7z|tar)$/i, FileArchive, "text-warn"],
];

/** The kind of file, from its name. */
export function FileIcon({ name, className, ...props }: Omit<ComponentProps<"svg">, "children"> & { name: string }) {
  const [, Icon, ink] = kinds.find(([pattern]) => pattern.test(name)) ?? [null, File, "text-ink-3"];
  return <Icon aria-hidden className={cn("size-4 shrink-0", ink, className)} {...props} />;
}

export type FileRowProps = Omit<ComponentProps<"li">, "children"> & {
  name: string;
  size?: number;
  /** After the size: who added it, what's wrong with it. */
  note?: ReactNode;
  href?: string;
  /** How much of it is up, out of 100. At 100 the bar turns into a tick. */
  progress?: number;
  onRemove?: () => void;
  actions?: ReactNode;
};

const fileRowWords = { remove: say.remove, stepDone: say.stepDone };

/** One file in a list. */
export function FileRow({ name, size, note, href, progress, onRemove, actions, className, ...props }: FileRowProps) {
  const { locale, Link } = useSettings();
  const t = useWords(fileRowWords);
  const share = progress === undefined ? 0 : Math.min(100, Math.max(0, progress));
  const done = share === 100;
  return (
    <li className={cn("relative flex min-h-12 items-center gap-3 px-3.5 py-2", className)} {...props}>
      <FileIcon name={name} />
      <div className="min-w-0 flex-1">
        {href ? <Link href={href} className="focus-ring relative block rounded-mark text-body font-medium text-ink hover:text-accent-ink touch:before:absolute touch:before:inset-x-0 touch:before:-top-2 touch:before:-bottom-4"><FileName name={name} /></Link> : <FileName name={name} className="text-body font-medium text-ink" />}
        {(size !== undefined || note) && <p className="text-caption text-ink-3 tabular-nums">{size !== undefined && formatBytes(size, locale)}{size !== undefined && note && " · "}{note}</p>}
      </div>
      {progress !== undefined && (
        <span className="grid h-6 min-w-9 shrink-0 items-center justify-items-end text-caption text-ink-3">
          <span aria-hidden data-hidden={done || undefined} className="bisel-file-share"><Ticker>{numberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(share / 100)}</Ticker></span>
          <svg viewBox="0 0 16 16" role="img" aria-label={done ? t.stepDone : undefined} aria-hidden={!done || undefined} data-done={done || undefined} className="bisel-file-tick size-4 text-good">
            <circle cx="8" cy="8" r="7.5" fill="currentColor" />
            <path d="M4.8 8.2 7 10.4 11.3 5.8" fill="none" stroke="var(--bisel-surface)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" pathLength={100} />
          </svg>
        </span>
      )}
      {actions}
      {onRemove && <IconButton size="sm" label={t.remove(name)} onClick={onRemove}><X aria-hidden /></IconButton>}
      {progress !== undefined && (
        <span role="progressbar" aria-label={name} aria-valuenow={Math.round(share)} data-done={done || undefined} className="bisel-file-bar absolute inset-x-3.5 bottom-0 h-0.5 overflow-clip rounded-full bg-surface-3">
          <span className="block size-full rounded-full bg-accent" style={{ "--share": share / 100 } as React.CSSProperties} />
        </span>
      )}
    </li>
  );
}

/** Files, one under another. A new one opens its place, and the rest close up when one goes. */
export function FileList({ label, children, className, ...props }: ComponentProps<"div"> & { label: string }) {
  return (
    <AutoSize className={cn("rounded-card lifted", className)} {...props}>
      <Rearrange as="ul" aria-label={label} className="[&>li]:border-line [&>li:not(:last-child)]:border-b">{children}</Rearrange>
    </AutoSize>
  );
}

export type FileUploadProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type" | "size"> & {
  /** The files chosen so far. */
  value?: File[];
  onValueChange?: (files: File[]) => void;
  /** Like an input's: ".pdf,image/*". */
  accept?: string;
  multiple?: boolean;
  /** The most each may weigh, in bytes. */
  maxSize?: number;
  name?: string;
  disabled?: boolean;
  /** Under the invitation: which files, how big. */
  hint?: ReactNode;
  /** How much of a file is up, out of 100. Left out, the files wait for the form. */
  progress?: (file: File) => number | undefined;
  className?: string;
};

function accepts(file: File, accept?: string): boolean {
  if (!accept) return true;
  return accept.split(",").map((each) => each.trim().toLowerCase()).some((each) => (each.startsWith(".") ? file.name.toLowerCase().endsWith(each) : each.endsWith("/*") ? file.type.startsWith(each.slice(0, -1)) : file.type === each));
}

/** Where files being dragged are: over the area, or anywhere else on the page. Dragging says so many times a second for as long as it lasts, and not a word when it's over. */
function useFilesDragged(area: RefObject<HTMLLabelElement | null>) {
  const [where, setWhere] = useState<"near" | "over" | null>(null);
  useEffect(() => {
    let timer = 0;
    const onOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files") || isOff(area.current?.control)) return;
      setWhere(area.current?.contains(event.target as Node) ? "over" : "near");
      clearTimeout(timer);
      timer = window.setTimeout(setWhere, 400, null);
    };
    const onEnd = () => {
      clearTimeout(timer);
      setWhere(null);
    };
    addEventListener("dragover", onOver, true);
    addEventListener("drop", onEnd, true);
    return () => {
      onEnd();
      removeEventListener("dragover", onOver, true);
      removeEventListener("drop", onEnd, true);
    };
  }, [area]);
  return where;
}

/** The last there was of something, to show while it closes. */
function useLast<Item>(items: Item[]): Item[] {
  const [last, setLast] = useState(items);
  if (items.length && items !== last) setLast(items);
  return items.length ? items : last;
}

const fileUploadWords = { dropFile: say.dropFile, dropFiles: say.dropFiles, dropHere: say.dropHere, fileTooLarge: say.fileTooLarge, fileWrongType: say.fileWrongType, itemCount: say.itemCount };

/** Files dropped, pasted or chosen, with what's wrong with the ones that can't be taken. */
export function FileUpload({ value, onValueChange, accept, multiple = true, maxSize, name, disabled, hint, progress, className, ref, ...props }: FileUploadProps) {
  const { locale } = useSettings();
  const t = useWords(fileUploadWords);
  const id = useId();
  const field = useField({ name, ...props });
  const input = useRef<HTMLInputElement>(null);
  const merged = useMergedRefs(input, ref);
  const [own, setOwn] = useState<File[]>([]);
  const files = value ?? own;
  const area = useRef<HTMLLabelElement>(null);
  const list = useRef<HTMLFieldSetElement>(null);
  const where = useFilesDragged(area);
  const over = where === "over";
  const [problems, setProblems] = useState<string[]>([]);
  const [listed, said] = [useLast(files), useLast(problems)];
  const set = (next: File[]) => {
    setOwn(next);
    onValueChange?.(next);
    // A form hears of what was dropped, pasted or removed too.
    queueMicrotask(() => input.current?.dispatchEvent(new Event("input", { bubbles: true })));
  };
  // The native input carries what the list shows, whoever changed it, so a plain form sends the same.
  useIsomorphicLayoutEffect(() => {
    const held = input.current?.files;
    if (!held || (held.length === files.length && files.every((file, index) => file === held[index]))) return;
    const transfer = new DataTransfer();
    files.forEach((file) => transfer.items.add(file));
    input.current!.files = transfer.files;
  });
  useFormReset(input, () => {
    setProblems([]);
    if (!files.length) return;
    setOwn([]);
    onValueChange?.([]);
  });
  const remove = (file: File) => {
    // Its cross goes with it. The focus goes on to the next one, or back to where files are chosen.
    const rows = [...(list.current?.querySelectorAll("li:not([data-leaving])") ?? [])];
    const at = files.indexOf(file);
    if (rows[at]?.contains(document.activeElement)) ((rows[at + 1] ?? rows[at - 1])?.querySelector("button") ?? input.current)?.focus();
    set(files.filter((each) => each !== file));
  };
  const add = (list: FileList | File[]) => {
    const wrong: string[] = [];
    const good = [...list].filter((file) => {
      if (!accepts(file, accept)) wrong.push(t.fileWrongType(file.name));
      else if (maxSize && file.size > maxSize) wrong.push(t.fileTooLarge(file.name, formatBytes(maxSize, locale)));
      else return !files.some((each) => each.name === file.name && each.size === file.size && each.lastModified === file.lastModified);
      return false;
    });
    setProblems(wrong);
    set(multiple ? [...files, ...good] : good.length ? good.slice(0, 1) : files);
  };
  return (
    <div className={cn("min-w-0", className)} onPaste={(event) => event.clipboardData.files.length && !isOff(input.current) && add(event.clipboardData.files)}>
      <label
        ref={area}
        data-files={where ?? undefined}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (!isOff(input.current)) add(event.dataTransfer.files);
        }}
        className="bisel-drop flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-card border border-dashed border-line-field bg-surface px-6 py-5 text-center has-disabled:cursor-not-allowed has-disabled:border-line-strong has-disabled:opacity-60 has-enabled:hover:border-ink-3 has-enabled:hover:bg-surface-2 has-enabled:active:bg-surface-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus data-files:border-accent data-[files=over]:bg-accent-soft"
      >
        <span className={cn("bisel-drop-icon mb-1 grid size-9 place-items-center rounded-full raised", where ? "text-accent-ink" : "text-ink-3")}><Upload aria-hidden className="size-4" /></span>
        <Swap id={String(over)} className="w-full text-body font-medium text-ink">{over ? t.dropHere : multiple ? t.dropFiles : t.dropFile}</Swap>
        {hint && <span className="text-caption text-ink-3">{hint}</span>}
        <input
          {...field}
          ref={merged}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-describedby={[field["aria-describedby"], problems.length && id].filter(Boolean).join(" ") || undefined}
          onChange={(event) => {
            const chosen = [...(event.target.files ?? [])];
            // Cancelling the picker empties the input; what was chosen stays.
            if (chosen.length) add(chosen);
            else set(files);
          }}
          className="sr-only"
        />
      </label>
      <Reveal open={problems.length > 0} className="pt-2">
        <ul id={id} role="alert" className="grid gap-0.5 text-caption text-bad">{said.map((problem) => <li key={problem}>{problem}</li>)}</ul>
      </Reveal>
      {/* Room for the card's shadow, which would be cut while it opens. */}
      <Reveal open={files.length > 0} className="-mx-4 -mb-6 px-4 pt-3 pb-6">
        <fieldset ref={list} disabled={disabled} className="contents">
          <FileList label={t.itemCount(listed.length)}>
            {listed.map((file) => <FileRow key={`${file.name}-${file.size}-${file.lastModified}`} name={file.name} size={file.size} progress={progress?.(file)} onRemove={() => remove(file)} />)}
          </FileList>
        </fieldset>
      </Reveal>
    </div>
  );
}
