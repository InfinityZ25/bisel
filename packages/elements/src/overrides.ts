/*
 * What can't be read from the types, by the names of the components.
 * Everything else is the same for all of them, so before adding one here, see
 * whether it isn't something every element should do.
 */
import { Fragment, h, type ComponentChildren } from "preact";

import type { Override } from "./define.js";
import type { Host } from "./host.js";
import { same } from "./meta.js";
import { atOnce } from "./react.js";

/** Shown and shut at once, so that whoever asks can go on with what's in it. */
const opens: Override["methods"] = {
  show() {
    this.open = true;
    atOnce();
  },
  close() {
    this.open = false;
    atOnce();
  },
};

type Row = Record<string, unknown>;
type Column = { id: string; header?: ComponentChildren; footer?: ComponentChildren; cell?: (row: Row) => ComponentChildren };
/** Each table's columns as they were made last, and what from. The same ones again, or every row would be drawn again. */
const made = new WeakMap<Host, { from: unknown[]; columns: Column[] }>();

export const overrides: Record<string, Override> = {
  Dialog: { methods: opens },
  Panel: { methods: opens },
  Modal: { methods: opens },
  ConfirmDialog: { methods: opens },
  Rearrange: { bare: true },
  // Only Chrome finds a choice that isn't right in its list.
  Select: { bare: true },
  Carousel: { apart: true },
  Splitter: { takes: ["bisel-splitter-pane"] },
  // It lays out two or four differently, and a slot is one to it, whatever's in it.
  StatGrid: {
    adapt(props, host) {
      if (Array.isArray(props.children)) return props;
      const more = Array.from({ length: Math.max(0, host.childElementCount - 1) }, () => h(Fragment, null));
      return { ...props, children: [props.children, ...more] };
    },
  },
  // Where React has a function for a cell, a page has parts: <bisel-part slot="cell:status:q-12">. Without either, it's the row's own value.
  Table: {
    needs: ["columns", "rows"],
    adapt(props, host) {
      const { columns, rowId = (row: Row) => row.id } = props as { columns?: Column[]; rowId?: (row: Row) => unknown };
      if (!columns) return props;
      const parts = Object.fromEntries(Object.entries(host._parts ?? {}).filter(([name]) => /^(?:cell|footer):/.test(name)));
      const from = [columns, props.rowId, ...Object.entries(parts).flat()];
      let own = made.get(host);
      if (!own || !same(own.from, from)) {
        own = { from, columns: columns.map((column) => ({
          header: column.id,
          ...column,
          cell: (row) => parts[`cell:${column.id}:${rowId(row)}`] ?? (column.cell ? column.cell(row) : (row[column.id] as ComponentChildren)),
          footer: parts[`footer:${column.id}`] ?? column.footer,
        })) };
        made.set(host, own);
      }
      return { ...props, rowId, columns: own.columns };
    },
  },
};
