/*
 * A bundler leaves out what a page doesn't use, but not a call it can't see into:
 * a memo() or a new Map() at the top of a file stays, and all it mentions stays
 * with it. Ours only ever make something to keep in a name, so each is marked as
 * safe to leave out along with that name.
 */
import ts from "typescript";

const { SyntaxKind: K } = ts;
const CALLS = new Set<ts.SyntaxKind>([K.CallExpression, K.NewExpression]);

export function pure(text: string, file: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : undefined);
  const at: number[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isFunctionLike(node) || ts.isClassLike(node) || ts.isTypeNode(node)) return;
    if (CALLS.has(node.kind) && !/[@#]__PURE__/.test(text.slice(node.getFullStart(), node.getStart(source)))) at.push(node.getStart(source));
    ts.forEachChild(node, visit);
  };
  for (const statement of source.statements) if (ts.isVariableStatement(statement)) visit(statement);
  // From the end, so that the places before still hold.
  return at.sort((one, other) => other - one).reduce((text, place) => `${text.slice(0, place)}/* @__PURE__ */ ${text.slice(place)}`, text);
}
