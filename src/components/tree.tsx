"use client";

import { ChevronRight, Folder, FolderOpen } from "lucide-react";
import { useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { fold } from "../lib/names.js";
import { useMergedRefs } from "../lib/refs.js";

import { FileIcon, FileName } from "./file.js";
import { Reveal } from "./motion.js";
import { useBisel } from "./provider.js";
import { Spinner } from "./spinner.js";

export type TreeNode = {
  id: string;
  name: string;
  /** Its children, or "later" to ask for them when it's opened. Left out, it's a leaf. */
  children?: TreeNode[] | "later";
  icon?: ReactNode;
  /** At the end of the row: a size, a count. */
  aside?: ReactNode;
};

export type TreeProps = Omit<ComponentProps<"ul">, "children" | "onSelect"> & {
  label: string;
  nodes: TreeNode[];
  /** Gets the children of a node marked "later". */
  load?: (node: TreeNode) => Promise<TreeNode[]>;
  selected?: string | null;
  onSelect?: (node: TreeNode) => void;
  defaultExpanded?: string[];
  className?: string;
};

type Row = { node: TreeNode; depth: number; parent: string | null; index: number; siblings: number };

/** Things inside things. One tab stop: arrows walk it, right opens, left closes, and letters jump. A branch opens where it is, and the ones below make room. */
export function Tree({ label, nodes, load, selected, onSelect, defaultExpanded = [], className, ref, ...props }: TreeProps) {
  const { t } = useBisel();
  const [expanded, setExpanded] = useState(() => new Set(defaultExpanded));
  const [loaded, setLoaded] = useState<Record<string, TreeNode[]>>({});
  const [states, setStates] = useState<Record<string, "loading" | "failed">>({});
  const [own, setOwn] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const root = useRef<HTMLUListElement>(null);
  const chosen = selected === undefined ? own : selected;

  const childrenOf = (node: TreeNode) => (node.children === "later" ? loaded[node.id] : node.children);
  const rows: Row[] = [];
  const walk = (list: TreeNode[], depth: number, parent: string | null) =>
    list.forEach((node, index) => {
      rows.push({ node, depth, parent, index, siblings: list.length });
      if (expanded.has(node.id)) walk(childrenOf(node) ?? [], depth + 1, node.id);
    });
  walk(nodes, 0, null);
  const stop = rows.some((row) => row.node.id === focused) ? focused : rows.some((row) => row.node.id === chosen) ? chosen : rows[0]?.node.id;

  const fetch = (node: TreeNode) => {
    if (node.children !== "later" || loaded[node.id] || states[node.id] === "loading" || !load) return;
    setStates((now) => ({ ...now, [node.id]: "loading" }));
    load(node).then(
      (children) => {
        setLoaded((now) => ({ ...now, [node.id]: children }));
        setStates(({ [node.id]: _, ...rest }) => rest);
      },
      () => setStates((now) => ({ ...now, [node.id]: "failed" })),
    );
  };
  const toggle = (node: TreeNode, open = !expanded.has(node.id)) => {
    if (!node.children) return;
    setExpanded((now) => {
      const next = new Set(now);
      if (open) next.add(node.id);
      else next.delete(node.id);
      return next;
    });
    if (open) fetch(node);
  };
  const focus = (id?: string | null) => {
    if (!id) return;
    setFocused(id);
    root.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.focus();
  };
  const choose = (node: TreeNode) => {
    setOwn(node.id);
    onSelect?.(node);
  };

  const onKeyDown = (event: KeyboardEvent, row: Row) => {
    const at = rows.indexOf(row);
    const open = expanded.has(row.node.id);
    const act: Record<string, () => void> = {
      ArrowDown: () => focus(rows[at + 1]?.node.id),
      ArrowUp: () => focus(rows[at - 1]?.node.id),
      Home: () => focus(rows[0]?.node.id),
      End: () => focus(rows[rows.length - 1]?.node.id),
      ArrowRight: () => (!row.node.children ? undefined : open ? focus(rows[at + 1]?.parent === row.node.id ? rows[at + 1].node.id : null) : toggle(row.node, true)),
      ArrowLeft: () => (open && row.node.children ? toggle(row.node, false) : focus(row.parent)),
      Enter: () => choose(row.node),
      " ": () => (row.node.children ? toggle(row.node) : choose(row.node)),
    };
    if (act[event.key]) {
      event.preventDefault();
      event.stopPropagation();
      act[event.key]();
    } else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      focus([...rows.slice(at + 1), ...rows.slice(0, at)].find((other) => fold(other.node.name).startsWith(fold(event.key)))?.node.id);
    }
  };

  const draw = (node: TreeNode, depth: number, at: number, siblings: number) => {
    const open = expanded.has(node.id);
    const on = node.id === chosen;
    const branch = Boolean(node.children);
    const children = childrenOf(node);
    const failed = states[node.id] === "failed";
    const waiting = states[node.id] === "loading";
    return (
      <li key={node.id} role="none">
        <div
          role="treeitem"
          data-node={node.id}
          aria-level={depth + 1}
          aria-posinset={at + 1}
          aria-setsize={siblings}
          aria-expanded={branch ? open : undefined}
          aria-selected={on}
          aria-busy={waiting || undefined}
          tabIndex={node.id === stop ? 0 : -1}
          onFocus={() => setFocused(node.id)}
          onKeyDown={(event) => onKeyDown(event, rows.find((row) => row.node.id === node.id)!)}
          onClick={(event) => {
            // The arrow only opens; the row also chooses.
            if (!(event.target as Element).closest("[data-toggle]")) choose(node);
            toggle(node);
          }}
          style={{ paddingInlineStart: `calc(0.375rem + ${depth} * 1.125rem)` }}
          className={cn("bisel-tree-row focus-ring-inset flex h-8 cursor-pointer items-center gap-1.5 rounded-item pe-2.5 text-ink select-none touch:h-11", on ? "bg-accent-soft text-accent-ink" : "hover:bg-surface-3 active:bg-line")}
        >
          <span data-toggle={branch || undefined} aria-hidden className="grid size-5 shrink-0 place-items-center text-ink-3">
            {branch && (
              <span className="bisel-swap place-items-center">
                <span data-hidden={waiting || undefined} className="grid"><ChevronRight className={cn("bisel-chevron icon-strong size-3.5", open ? "rotate-90" : "rtl:rotate-180")} /></span>
                <span data-hidden={!waiting || undefined} className="grid">{waiting && <Spinner className="size-3.5" />}</span>
              </span>
            )}
          </span>
          {node.icon ?? (branch ? (
            <span aria-hidden className="bisel-tree-folder grid shrink-0">
              <Folder data-hidden={open || undefined} className="size-4 text-ink-3" />
              <FolderOpen data-hidden={!open || undefined} className="size-4 text-accent-ink" />
            </span>
          ) : <FileIcon name={node.name} />)}
          <FileName name={node.name} className={cn("flex-1", on && "font-medium")} />
          {node.aside && <span className="shrink-0 text-caption text-ink-3 tabular-nums">{node.aside}</span>}
        </div>
        {branch && (
          <Reveal open={open && Boolean(failed || children?.length)}>
            {failed ? (
              <p role="alert" style={{ paddingInlineStart: `calc(2.125rem + ${depth} * 1.125rem)` }} className="py-1 text-small text-ink-3">
                {t.loadFailed}. <button
                  type="button"
                  onClick={() => {
                    // It goes as it's pressed, so the focus moves to what it belongs to.
                    focus(node.id);
                    fetch(node);
                  }}
                  className="focus-ring cursor-pointer rounded-mark font-medium text-accent-ink"
                >
                  {t.retry}
                </button>
              </p>
            ) : (
              <ul role="none" className="relative">
                {children?.map((child, index) => draw(child, depth + 1, index, children.length))}
                {/* From under the arrow to the last thing in it, over the rows, so no highlight cuts it. */}
                <span aria-hidden style={{ insetInlineStart: `calc(1rem + ${depth} * 1.125rem)` }} className="pointer-events-none absolute inset-y-0.5 w-px -translate-x-1/2 bg-ink-3/25 rtl:translate-x-1/2" />
              </ul>
            )}
          </Reveal>
        )}
      </li>
    );
  };

  return (
    <ul ref={useMergedRefs(root, ref)} role="tree" aria-label={label} className={cn("min-w-0 text-body", className)} {...props}>
      {nodes.map((node, index) => draw(node, 0, index, nodes.length))}
    </ul>
  );
}
