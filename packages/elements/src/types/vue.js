/*
 * What Vue's compiler has to know of the elements. It's given a template as a
 * tree, before it has done anything to it, and what's written the short way is
 * written out: v-model="on" on a switch is :checked="on" and @checked-change="on
 * = $event.detail". So what comes of it is what anybody could have written, and
 * nothing of this is in the page.
 */
const { pairs, words } = /* made by scripts/types.mjs */ {};
const camel = (name) => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
/** A name of several words as HTML has it, for rowId: a server writes it in the page, and there it would be rowid. */
const spelled = new Map(words.map((name) => [camel(name), name]));
const written = (name) => spelled.get(name) ?? name;

/* Vue's own numbers for what's in the tree. */
const ELEMENT = 1;
const EXPRESSION = 4;
const ATTRIBUTE = 6;
const DIRECTIVE = 7;

const isElement = (tag) => tag.startsWith("bisel-");
const fixed = (content, loc) => ({ type: EXPRESSION, content, isStatic: true, constType: 3, loc });
const directive = (name, arg, exp, { loc }) => ({ type: DIRECTIVE, name, rawName: `${name === "on" ? "@" : ":"}${arg}`, arg: fixed(arg, loc), exp, modifiers: [], loc });

function writeOut(node) {
  const two = pairs[node.tag] ?? {};
  node.props = node.props.flatMap((each) => {
    if (each.type === ATTRIBUTE) each.name = written(each.name);
    if (each.type !== DIRECTIVE || (each.arg && !each.arg.isStatic)) return each;
    if (each.name === "bind" && each.arg) {
      each.arg.content = written(each.arg.content);
      return each;
    }
    if (each.name !== "model" || !each.exp) return each;
    const prop = each.arg ? camel(each.arg.content) : two[""];
    // Without a pair it's an input, and Vue knows what to do with one.
    if (!two[prop]) return each;
    const [event, value = "$event.detail"] = two[prop];
    return [directive("bind", written(prop), each.exp, each), directive("on", event, { type: EXPRESSION, content: `${each.exp.content} = ${value}`, isStatic: false, constType: 0, loc: each.exp.loc }, each)];
  });
}
function walk(node) {
  if (node.type === ELEMENT && isElement(node.tag)) writeOut(node);
  node.children?.forEach(walk);
}

export const bisel = {
  isCustomElement: isElement,
  // It's called for every node. The first is the root, and there all of it is still as it was written.
  nodeTransforms: [(node) => void (node.type === 0 && walk(node))],
};
