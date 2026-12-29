import { cn } from "@bisel/react";
import { memo, useLayoutEffect, useRef } from "react";

import { Bar, useCarry, type Zone } from "./dock-bar.js";
import { foldsIn, least, leastWide, pull, sharesIn, titles, widthsIn, type Desk, type PanelId } from "./model/desk.js";
import { Panel } from "./panels.js";
import { deskNow, get, set, setDesk, useStore } from "./store.js";
import { useTall } from "./tall.js";

/*
 * The desk itself. Every panel is laid down flat, side by side in the page and
 * wherever its stack says on the screen, so none of them is taken apart when
 * another is moved. All of it is worked out by the browser, in percentages.
 */

const GAP = 6;
/** How tall the bar over a stack is, with the panels' names on it. */
const HEAD = 32;
/** With less than this there are two columns, or none of three is of any use. */
const SLIM = 1010;

type Box = { left: string; top: string; width: string; height: string };
type Placed = { column: number; stack: number; box: Box; body: Box; shown: PanelId; panels: PanelId[]; folded: boolean; squeezed: boolean };
type Edge = { column: number; stack: number | null; box: Box; share: number };

const part = (share: number, gaps: number, plus: number) => `calc((100% - ${gaps}px) * ${share.toFixed(5)} + ${plus}px)`;
/** Where everything stands, for a desk as it's described, and so many pixels wide and tall. */
function layOut(desk: Desk, across: number, tall: number, fore: readonly PanelId[]): { stacks: Placed[]; edges: Edge[] } {
  const stacks: Placed[] = [];
  const edges: Edge[] = [];
  const gaps = GAP * (desk.length - 1);
  const widths = widthsIn(desk, across && across - gaps);
  let before = 0;
  desk.forEach((column, at) => {
    const wide = widths[at];
    const left = part(before, gaps, at * GAP);
    const width = part(wide, gaps, 0);
    if (at) edges.push({ column: at - 1, stack: null, share: desk[at - 1].wide, box: { left: part(before, gaps, at * GAP - GAP), width: `${GAP}px`, top: "0px", height: "100%" } });
    // What's folded is its bar and nothing else. The rest share what's left.
    const squeezed = foldsIn(column.stacks, tall, HEAD, GAP, fore);
    const all = column.stacks.map((each, place) => ({ ...each, folded: each.folded === true || squeezed.has(place) }));
    const down = GAP * (all.length - 1) + all.filter((each) => each.folded).length * HEAD;
    const shares = sharesIn(all.filter((each) => !each.folded), Math.max(0, tall - down));
    let [over, fixed] = [0, 0];
    all.forEach((stack, place) => {
      const share = stack.folded ? 0 : shares.shift()!;
      const top = part(over, down, fixed);
      const height = stack.folded ? `${HEAD}px` : part(share, down, 0);
      if (place && !stack.folded && !all[place - 1].folded) edges.push({ column: at, stack: place - 1, share: all[place - 1].tall, box: { left, width, top: part(over, down, fixed - GAP), height: `${GAP}px` } });
      stacks.push({
        column: at, stack: place, shown: stack.shown, panels: stack.panels, folded: stack.folded, squeezed: squeezed.has(place),
        box: { left, width, top, height },
        body: { left, width, top: part(over, down, fixed + HEAD), height: part(share, down, -HEAD) },
      });
      over += share;
      fixed += GAP + (stack.folded ? HEAD : 0);
    });
    before += wide;
  });
  return { stacks, edges };
}

export function Dock() {
  const desk = useStore(deskNow);
  const fore = useStore((state) => state.fore);
  const area = useRef<HTMLDivElement>(null);
  const wide = useTall(area, 0, "clientWidth");
  const { stacks, edges } = layOut(desk, wide, useTall(area, 0), fore);
  const { zone, carried, carry } = useCarry(area);
  useLayoutEffect(() => {
    const narrow = (wide || area.current!.clientWidth) < SLIM;
    if (narrow !== get().narrow) set({ narrow });
  }, [wide]);
  return (
    <div className="min-h-0 flex-1 bg-canvas p-1.5">
      <div ref={area} className="contango-dock relative h-full" data-carried={carried ?? undefined}>
        {/* Each bar right before what it's over, as it's read and as the keys go. */}
        {stacks.flatMap((each) => [
          <div key={`bar-${each.panels[0]}`} data-stack={`${each.column}|${each.stack}`} className="lifted edge absolute overflow-hidden rounded-card" style={{ position: "absolute", ...each.box }}>
            <Bar {...each} carry={carry} />
          </div>,
          !each.folded && <Body key={each.shown} id={each.shown} {...each.body} />,
        ])}
        {edges.map((edge) => <Handle key={`${edge.column}|${edge.stack}`} edge={edge} area={area} />)}
        {zone && <DropZone zone={zone} />}
      </div>
    </div>
  );
}

const Body = memo(function Body({ id, ...box }: { id: PanelId } & Box) {
  return <div id={`contango-${id}`} role="tabpanel" aria-label={titles[id]} tabIndex={-1} data-panel={id} className="contango-body focus-ring-inset absolute overflow-hidden rounded-b-card" style={box}><Panel id={id} /></div>;
});

/** From panel to panel, wherever the keys are now. */
export function goPanel(by: 1 | -1) {
  const all = [...document.querySelectorAll<HTMLElement>("[data-panel]")];
  const at = all.findIndex((each) => each.contains(document.activeElement));
  // From a bar it's the panel under it.
  const bar = at < 0 ? all.findIndex((each) => each.previousElementSibling?.contains(document.activeElement)) : -1;
  all[bar >= 0 && by > 0 ? bar : ((at < 0 ? (bar >= 0 ? bar : by > 0 ? -1 : 0) : at) + by + all.length) % all.length]?.focus();
}

/** The line between two of them. It's pulled, or moved with the arrows. */
function Handle({ edge: { column, stack, share, box }, area }: { edge: Edge; area: React.RefObject<HTMLDivElement | null> }) {
  const down = stack !== null;
  const from = useRef<{ at: number; desk: Desk; size: number } | null>(null);
  const change = setDesk;
  const floorOf = (desk: Desk, size: number) => {
    if (!down) return Math.min(24, (Math.min(...desk.slice(column, column + 2).flatMap(({ stacks }) => stacks.map(({ shown }) => leastWide[shown]))) / size) * 100);
    const both = [desk[column].stacks[stack], desk[column].stacks[stack + 1]];
    return Math.min(40, (Math.min(...both.map((each) => least[each.shown])) / size) * 100);
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={down ? "horizontal" : "vertical"}
      aria-label={down ? "How tall these two are" : "How wide these two are"}
      aria-valuenow={Math.round(share)}
      aria-valuemin={10}
      aria-valuemax={90}
      className={cn("contango-handle group absolute z-10 touch-none outline-none", down ? "cursor-row-resize" : "cursor-col-resize")}
      style={box}
      onPointerDown={(event) => {
        if (event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const frame = area.current!.getBoundingClientRect();
        change((desk) => {
          from.current = { at: down ? event.clientY : event.clientX, desk, size: down ? frame.height : frame.width };
          return desk;
        });
      }}
      onPointerMove={(event) => {
        if (!from.current) return;
        const { at, desk, size } = from.current;
        const moved = (((down ? event.clientY : event.clientX) - at) / size) * 100;
        change(() => pull(desk, column, stack, moved, floorOf(desk, size)));
      }}
      onPointerUp={() => void (from.current = null)}
      onPointerCancel={() => void (from.current = null)}
      onKeyDown={(event) => {
        const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
        if (!by || down !== /Up|Down/.test(event.key)) return;
        event.preventDefault();
        change((desk) => pull(desk, column, stack, by * (event.shiftKey ? 6 : 2)));
      }}
    ><i aria-hidden className="contango-grip" /></div>
  );
}

/** Where it will be, if it's let go of here. */
const DropZone = ({ zone }: { zone: Zone }) => <div aria-hidden className="contango-zone pointer-events-none absolute z-20 rounded-card" style={{ transform: `translate(${zone.x}px, ${zone.y}px)`, width: zone.width, height: zone.height }} />;
