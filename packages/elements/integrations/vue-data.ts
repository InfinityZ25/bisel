/*
 * Vue leaves an object out of what a server writes, since an attribute is
 * words, and then there'd be nothing to draw a table with. In what the server
 * runs, and only there, data for one of ours is written as JSON. On the page
 * Vue gives it the real thing, functions and all.
 */
type Expression = { content: string; isStatic: boolean };
type Prop = { type: number; name: string; arg?: Expression; exp?: Expression };
type Node = { type: number; tag?: string; props?: Prop[]; children?: Node[]; loc: unknown };

/* Vue's own numbers for what's in a template. */
const ROOT = 0;
const ELEMENT = 1;
const TEXT = 2;
const ATTRIBUTE = 6;
const DIRECTIVE = 7;

function walk(node: Node) {
  for (const child of node.children ?? []) walk(child);
  if (node.type !== ELEMENT || !node.tag?.startsWith("bisel-")) return;
  let some = false;
  for (const { type, name, arg, exp } of node.props ?? []) {
    if (type !== DIRECTIVE || name !== "bind" || !arg?.isStatic || !exp?.content || /^(?:class|style|key|ref)$/.test(arg.content)) continue;
    exp.content = `((it) => it && typeof it === "object" ? JSON.stringify(it) : it)(${exp.content})`;
    some = true;
  }
  // What's on the page then isn't what Vue would have written, and in development it would say so.
  if (some) node.props!.push({ type: ATTRIBUTE, name: "data-allow-mismatch", loc: node.loc, value: { type: TEXT, content: "attribute", loc: node.loc } } as never);
}
/** Called for everything in a template. The first is the root, and there all of it is still as it was written. */
export const drawsData = (node: Node, { ssr }: { ssr?: boolean }) => void (ssr && node.type === ROOT && walk(node));
