/* A small still life: one thing on a table, its shadow, and the wall behind. Lit from the same side as the page. */
import { cn } from "@bisel/react";
import { Suspense, use, useId, useMemo, type ComponentProps } from "react";

import { pen, type Thing } from "./light.js";
import { season } from "./lots.js";
import * as household from "./things/household.js";

type Things = Record<string, Thing>;
/** Something React can ask about without waiting a turn, once it's there. */
type Soon = Promise<Things> & { status?: string; value?: Things };
/* The first sale is drawn with the page. The others come when somebody is about to look: a sale at a time, as they're sold. */
const now = household as unknown as Things;
const later = [null, () => import("./things/sea.js"), () => import("./things/uncle.js"), () => import("./things/noises.js"), () => import("./things/evening.js")] as (null | (() => Promise<unknown>))[];
const coming: Soon[] = [];
const saleOf = (lot: string) => season.findIndex((sale) => sale.lots.includes(lot));
function fetchSale(sale: number): Soon {
  return (coming[sale] ??= (later[sale]?.() ?? Promise.resolve(now)).then((things) => Object.assign(coming[sale], { status: "fulfilled", value: things }).value) as Soon);
}
export const fetchThing = (lot: string) => fetchSale(saleOf(lot));
export const fetchThings = () => later.forEach((_, sale) => void fetchSale(sale));
/** What a lot looks like. Whoever asks too soon waits for it, in the nearest Suspense. */
export const useThing = (lot: string): Thing => now[lot] ?? use(fetchThing(lot) as Promise<Things>)[lot];

/** Where the table begins, and where things stand on it. */
const TABLE = 262;
const FOOT = 318;
/** Thrown to the left and towards you, as far as the sun is low. */
const THROWN = `matrix(1 0 1.05 -.27 ${-1.05 * FOOT} ${FOOT * 1.27})`;

export type StillProps = Omit<ComponentProps<"svg">, "children"> & {
  lot: string;
  /** How much of the room round it is seen: all of it, or only the thing and its shadow, to stand on something else. */
  room?: boolean;
  /** Describes it, where it isn't next to its name. */
  label?: string;
  /** The name of the drawing, for whoever else wants to show it. */
  drawn?: string;
};

export const Wall = () => <><rect x="-1800" width="4000" height="700" y="-438" className="gavel-wall" /><rect x="-1800" y={TABLE} width="4000" height="600" className="gavel-table" /><rect x="-1800" y={TABLE} width="4000" height="2" className="gavel-table-edge" /></>;
/** The same drawing again, as it looks from close up: what's only seen under a loupe is seen. */
export const Closer = ({ drawn }: { drawn: string }) => <><Wall /><use href={`#${drawn}`} className="gavel-cast" transform={THROWN} /><use href={`#${drawn}`} className="gavel-closer" /></>;

/** Letters and digits only, for a name that goes in an address. */
export const useDrawnId = () => `g${useId().replace(/[^a-z0-9]/gi, "")}`;

export function Still(props: StillProps) {
  const { lot: _, label: __, drawn: ___, room, className, ...rest } = props;
  return (
    <Suspense fallback={<svg viewBox="0 0 400 400" aria-hidden className={cn("gavel-still", className)} {...rest}>{room && <Wall />}</svg>}>
      <Drawn {...props} />
    </Suspense>
  );
}
function Drawn({ lot, room = false, label, drawn: named, className, ...props }: StillProps) {
  const own = useDrawnId();
  const id = named ?? own;
  const thing = useThing(lot);
  const drawn = useMemo(() => thing.draw(pen(id)), [thing, id]);
  return (
    <svg viewBox="0 0 400 400" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("gavel-still", className)} {...props}>
      {room && <Wall />}
      <use href={`#${id}`} className="gavel-cast" transform={THROWN} />
      <g id={id} data-thing dangerouslySetInnerHTML={{ __html: drawn }} />
    </svg>
  );
}
