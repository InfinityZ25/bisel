import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";

const folder = new URL("../src/components/", import.meta.url);

/** The components that give an element a ref of their own and then all they were given, with a ref for someone else in it. */
function takenOver(file: string) {
  const found: string[] = [];
  const source = ts.createSourceFile(file, readFileSync(new URL(file, folder), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  (function visit(node: ts.Node) {
    ts.forEachChild(node, visit);
    if (!ts.isJsxAttributes(node)) return;
    const own = node.properties.findIndex((each) => ts.isJsxAttribute(each) && each.name.getText() === "ref");
    const all = node.properties.findLastIndex(ts.isJsxSpreadAttribute);
    if (own < 0 || all < own) return;
    let around: ts.Node = node;
    while (around && !ts.isFunctionDeclaration(around)) around = around.parent;
    const takes = (around as ts.FunctionDeclaration | undefined)?.parameters[0];
    if (!takes || !ts.isObjectBindingPattern(takes.name)) return;
    const { elements } = takes.name;
    const rest = elements.find((each) => each.dotDotDotToken)?.name.getText();
    const passes = (node.properties[all] as ts.JsxSpreadAttribute).expression.getText() === rest;
    // One whose own type has no ref can't be given one by accident.
    const typed = /ref/.test(takes.type?.getText() ?? "") || /Props$/.test(takes.type?.getText() ?? "");
    if (passes && typed && !elements.some((each) => (each.propertyName ?? each.name).getText() === "ref")) found.push(`${file}: ${(around as ts.FunctionDeclaration).name?.text}`);
  })(source);
  return found;
}

it("no component loses its own ref to the one it's given: useMergedRefs keeps both", () => {
  expect(readdirSync(folder).filter((file) => file.endsWith(".tsx")).flatMap(takenOver)).toEqual([]);
});
