import type { WebLink, WebNode } from "@bisel/react";

export const PARTS = ["Orders", "Stock", "Accounts"];
const nodes: WebNode[] = PARTS.flatMap((part, kind) => Array.from({ length: 40 }, (_, at) => ({ id: at === 1 ? `${part.toLowerCase()}/audit` : `${part.toLowerCase()}/${at}`, kind })));
/** Each uses one before it in its own part. One of the accounts reaches into the stock. */
const links: WebLink[] = [...nodes.flatMap(({ id: from }, at) => (at % 40 ? [{ from, to: nodes[at - 1 - ((at * 7) % (at % 40))].id }] : [])), ...[43, 49, 54].map((at) => ({ from: "accounts/audit", to: nodes[at].id }))];
export const modules = () => ({ nodes, links });
