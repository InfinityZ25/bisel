/*
 * Things that are tied to each other, with no first and no last. Who's beside
 * whom, and the shortest way from one to another. Nothing in it knows how it's
 * drawn.
 */

export type WebNode = {
  id: string;
  /** What it's called, when that isn't its id. */
  name?: string;
  /** Which of the kinds it is, by its place in `kinds`. */
  kind?: number;
  /** How much it stands for: a disc's area. Without any, it's by how many it's joined to. */
  size?: number;
};
export type WebLink = {
  from: string;
  to: string;
  /** How strong the tie is. 1, if it isn't said. */
  weight?: number;
};

export type Ties = {
  readonly nodes: readonly WebNode[];
  readonly at: ReadonlyMap<string, number>;
  /** For each tie, what it joins and how strong it is. Two between the same are one. */
  readonly from: Uint32Array;
  readonly to: Uint32Array;
  readonly weight: Float64Array;
  /** For each node, its ties, the strongest first. */
  readonly beside: readonly (readonly { node: number; tie: number }[])[];
};

export function tiesOf(nodes: readonly WebNode[], links: readonly WebLink[]): Ties {
  const at = new Map(nodes.map(({ id }, index) => [id, index]));
  const all = new Map<number, { from: number; to: number; weight: number }>();
  for (const { from, to, weight = 1 } of links) {
    const [one, other] = [at.get(from), at.get(to)];
    // What's tied to itself, or to nobody that's there, is no tie.
    if (one === undefined || other === undefined || one === other || !(weight > 0)) continue;
    const [low, high] = one < other ? [one, other] : [other, one];
    const known = all.get(low * nodes.length + high);
    if (known) known.weight += weight;
    else all.set(low * nodes.length + high, { from: low, to: high, weight });
  }
  const ties = [...all.values()];
  const beside: { node: number; tie: number }[][] = nodes.map(() => []);
  ties.forEach(({ from, to }, tie) => {
    beside[from].push({ node: to, tie });
    beside[to].push({ node: from, tie });
  });
  for (const mine of beside) mine.sort((one, other) => ties[other.tie].weight - ties[one.tie].weight || one.node - other.node);
  return { nodes, at, from: Uint32Array.from(ties, ({ from }) => from), to: Uint32Array.from(ties, ({ to }) => to), weight: Float64Array.from(ties, ({ weight }) => weight), beside };
}

/** The way from one to another through the fewest others, the ends included. Of two as short, the one with the stronger ties, and it's the same way back. Empty when there's none. */
export function wayBetween({ beside, weight }: Ties, from: number, to: number): { nodes: number[]; ties: number[] } {
  if (from === to) return { nodes: [from], ties: [] };
  const steps = new Int32Array(beside.length).fill(-1);
  // As a current would have it: a weak tie resists, and what's in a row adds up.
  const against = new Float64Array(beside.length);
  const before = beside.map((): { node: number; tie: number } | null => null);
  steps[from] = 0;
  let edge = [from];
  while (edge.length && steps[to] < 0) {
    const next = new Set<number>();
    for (const node of edge)
      for (const { node: other, tie } of beside[node]) {
        if (steps[other] >= 0 && steps[other] <= steps[node]) continue;
        const all = against[node] + 1 / weight[tie];
        if (steps[other] >= 0 && all >= against[other]) continue;
        steps[other] = steps[node] + 1;
        against[other] = all;
        before[other] = { node, tie };
        next.add(other);
      }
    edge = [...next];
  }
  if (steps[to] < 0) return { nodes: [], ties: [] };
  const [nodes, ties] = [[to], [] as number[]];
  for (let at = before[to]; at; at = before[at.node]) {
    nodes.unshift(at.node);
    ties.unshift(at.tie);
  }
  return { nodes, ties };
}
