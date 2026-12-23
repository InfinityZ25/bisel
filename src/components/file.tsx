"use client";

import { File, FileArchive, FileImage, FileSpreadsheet, FileText, FileVideo, Upload, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { formatBytes } from "../lib/numbers.js";

import { IconButton } from "./button.js";
import { useField } from "./field.js";
import { useBisel } from "./provider.js";

/** Splits before the extension, so what tells files apart is never the part cut off. */
function halves(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 && name.length - dot <= 6 ? name.slice(dot) : "";
  const stem = extension ? name.slice(0, dot) : name;
  const tail = stem.length > 12 ? stem.slice(-6) : "";
  return [tail ? stem.slice(0, -6) : stem, tail + extension];
}

/** A file's name in one line. Too long, it loses its middle and keeps its end: "Alder table, final dra…ised.pdf". */
export function FileName({ name, className }: { name: string; className?: string }) {
  const [start, end] = halves(name);
  return (
    <span title={name} className={cn("flex min-w-0", className)}>
      <span className="truncate whitespace-pre">{start}</span>
      <span className="shrink-0 whitespace-pre">{end}</span>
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
export function FileIcon({ name, className }: { name: string; className?: string }) {
  const [, Icon, ink] = kinds.find(([pattern]) => pattern.test(name)) ?? [null, File, "text-ink-3"];
  return <Icon aria-hidden className={cn("size-4 shrink-0", ink, className)} />;
}

export type FileRowProps = {
  name: string;
  size?: number;
  /** After the size: who added it, what's wrong with it. */
  note?: ReactNode;
  href?: string;
  /** How much of it is up, out of 100. */
  progress?: number;
  onRemove?: () => void;
  actions?: ReactNode;
};

/** One file in a list. */
export function FileRow({ name, size, note, href, progress, onRemove, actions }: FileRowProps) {
  const { t, locale, Link } = useBisel();
  return (
    <li className="relative flex min-h-12 items-center gap-3 px-3.5 py-2">
      <FileIcon name={name} />
      <div className="min-w-0 flex-1">
        {href ? <Link href={href} className="focus-ring block rounded-mark text-body font-medium text-ink hover:text-accent-ink"><FileName name={name} /></Link> : <FileName name={name} className="text-body font-medium text-ink" />}
        {(size !== undefined || note) && <p className="text-caption text-ink-3 tabular-nums">{size !== undefined && formatBytes(size, locale)}{size !== undefined && note && " · "}{note}</p>}
      </div>
      {actions}
      {onRemove && <IconButton size="sm" label={t.remove(name)} onClick={onRemove}><X aria-hidden /></IconButton>}
      {progress !== undefined && progress < 100 && (
        <span role="progressbar" aria-label={name} aria-valuenow={Math.round(progress)} className="absolute inset-x-3.5 bottom-0 h-0.5 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full rounded-full bg-accent transition-[width] duration-(--bisel-duration-base)" style={{ width: `${progress}%` }} />
        </span>
      )}
    </li>
  );
}

/** Files, one under another. */
export function FileList({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <ul aria-label={label} className={cn("divide-y divide-line rounded-card lifted", className)}>{children}</ul>;
}

export type FileUploadProps = {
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
  className?: string;
};

function accepts(file: File, accept?: string): boolean {
  if (!accept) return true;
  return accept.split(",").map((each) => each.trim().toLowerCase()).some((each) => (each.startsWith(".") ? file.name.toLowerCase().endsWith(each) : each.endsWith("/*") ? file.type.startsWith(each.slice(0, -1)) : file.type === each));
}

/** Files dropped, pasted or chosen, with what's wrong with the ones that can't be taken. */
export function FileUpload({ value, onValueChange, accept, multiple = true, maxSize, name, disabled, hint, className }: FileUploadProps) {
  const { t, locale } = useBisel();
  const id = useId();
  const field = useField<{ id?: string; name?: string; "aria-describedby"?: string }>({ name });
  const input = useRef<HTMLInputElement>(null);
  const [own, setOwn] = useState<File[]>([]);
  const files = value ?? own;
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const set = (next: File[]) => {
    setOwn(next);
    onValueChange?.(next);
    // The native input carries them, so a plain form sends them too.
    if (input.current) {
      const transfer = new DataTransfer();
      next.forEach((file) => transfer.items.add(file));
      input.current.files = transfer.files;
    }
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
    <div className={cn("min-w-0", className)} onPaste={(event) => event.clipboardData.files.length && !disabled && add(event.clipboardData.files)}>
      <label
        onDragEnter={(event) => event.dataTransfer.types.includes("Files") && setOver(true)}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node) && setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (!disabled) add(event.dataTransfer.files);
        }}
        className={cn(
          "flex min-h-28 flex-col items-center justify-center gap-1 rounded-card border border-dashed px-6 py-5 text-center transition-colors duration-(--bisel-duration-press) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
          disabled ? "cursor-not-allowed border-line-strong opacity-60" : "cursor-pointer border-line-field hover:border-ink-3 hover:bg-surface-2",
          over ? "border-accent bg-accent-soft" : "bg-surface",
        )}
      >
        <span className={cn("mb-1 grid size-9 place-items-center rounded-full raised transition-[translate] duration-(--bisel-duration-base) ease-settle motion-safe:data-over:-translate-y-0.5", over ? "text-accent-ink" : "text-ink-3")} data-over={over || undefined}><Upload aria-hidden className="size-4" /></span>
        <span className="text-body font-medium text-ink">{over ? t.dropHere : t.dropFiles}</span>
        {hint && <span className="text-caption text-ink-3">{hint}</span>}
        <input
          ref={input}
          {...field}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-describedby={problems.length ? id : field["aria-describedby"]}
          onChange={(event) => {
            const chosen = [...(event.target.files ?? [])];
            // Cancelling the picker empties the input; what was chosen stays.
            if (chosen.length) add(chosen);
            else set(files);
          }}
          className="sr-only"
        />
      </label>
      {problems.length > 0 && <ul id={id} role="alert" className="bisel-appear mt-2 space-y-0.5 text-caption text-bad">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
      {files.length > 0 && (
        <FileList label={t.itemCount(files.length)} className="mt-3">
          {files.map((file) => <FileRow key={`${file.name}-${file.size}-${file.lastModified}`} name={file.name} size={file.size} onRemove={() => set(files.filter((each) => each !== file))} />)}
        </FileList>
      )}
    </div>
  );
}
