import type { FlowLink, FlowNode } from "@bisel/react";

/** Two hundred places in four layers, each with a few ways on. Yours are lists like these. */
const row = (kind: string, count: number) => Array.from({ length: count }, (_, at) => `${kind} ${at + 1}`);
const layers = [row("Wood", 44), row("Mill", 26), row("Yard", 22), row("Workshop", 108)];
const ways = layers.slice(0, -1).flatMap((from, layer) => {
  const to = layers[layer + 1];
  return from.flatMap((source, at) => Array.from({ length: 6 }, (_, way): FlowLink => ({ from: source, to: to[(Math.floor((at / from.length) * to.length) + way * way) % to.length], value: 1 + ((at * 7 + way * 3) % 11) })));
});
const made = { links: ways, nodes: layers.flatMap((names, layer) => names.map((id): FlowNode => ({ id, layer }))), woods: layers[0] };
export const boards = () => made;
