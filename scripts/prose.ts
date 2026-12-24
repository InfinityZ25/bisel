/*
 * A guide as Markdown, read from its own source: its title, its sections, the
 * code it shows and the tables it draws from lists. What moves or is played
 * with has no words, so it's left out.
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import ts from "typescript";

import { parse } from "./read.js";

export type Prose = { name: string; lead: string; sections: { id: string; title: string; text: string }[] };

const languages: Record<string, string> = { tsx: "tsx", ts: "ts", css: "css", sh: "sh", html: "html", md: "md" };
export const fence = (code: string, lang: string, title = "") => {
  // One more tick than the code has in a row.
  const ticks = "`".repeat(Math.max(3, ...[...code.matchAll(/`{3,}/g)].map((match) => match[0].length + 1)));
  return `${title ? `${title}:\n\n` : ""}${ticks}${lang}\n${code.trim()}\n${ticks}`;
};
/** Rows as a table, with the bars in them out of the way. */
export const table = (head: string[], rows: string[][]) => {
  const line = (cells: string[]) => `| ${cells.map((cell) => cell.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ")).join(" | ")} |`;
  return [line(head), line(head.map(() => "---")), ...rows.map(line)].join("\n");
};

/** Text as JSX reads it: a line's end is a space, or nothing where the line is empty. */
const jsxText = (text: string) => {
  const lines = text.split("\n");
  return lines.map((line, at) => (at === 0 ? line : line.trimStart())).map((line, at) => (at === lines.length - 1 ? line : line.trimEnd())).filter((line, at) => line || (lines.length === 1 && at === 0)).join(" ");
};

export function readProse(file: string): Prose {
  const source = parse(file);
  const declared = new Map<string, ts.Node>();
  const snippets = new Map<string, string>();
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause?.name) {
      const from = (statement.moduleSpecifier as ts.StringLiteral).text;
      if (from.endsWith("?code")) snippets.set(statement.importClause.name.text, resolve(dirname(file), from.slice(0, -5)));
    } else if (ts.isVariableStatement(statement)) for (const each of statement.declarationList.declarations) declared.set(each.name.getText(), each);
    else if (ts.isFunctionDeclaration(statement) && statement.name) declared.set(statement.name.text, statement);
  }

  const opening = (node: ts.Node) => (ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : undefined);
  const attribute = (node: ts.Node, name: string): ts.Node | undefined => {
    const found = opening(node)?.attributes.properties.find((each) => ts.isJsxAttribute(each) && each.name.getText() === name) as ts.JsxAttribute | undefined;
    return found?.initializer && ts.isJsxExpression(found.initializer) ? found.initializer.expression : found?.initializer;
  };
  const said = (node: ts.Node | undefined): string => {
    if (!node) return "";
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isNumericLiteral(node)) return node.text;
    if (ts.isPrefixUnaryExpression(node)) return node.getText();
    if (ts.isJsxText(node)) return jsxText(node.text);
    if (ts.isJsxExpression(node)) return node.expression ? said(node.expression) : "";
    if (ts.isJsxFragment(node)) return node.children.map(said).join("");
    const tag = opening(node)?.tagName.getText();
    if (!tag) return "";
    const inside = ts.isJsxElement(node) ? node.children.map(said).join("") : "";
    if (tag === "code") return `\`${inside}\``;
    if (tag === "strong" || tag === "b") return `**${inside}**`;
    if (tag === "em" || tag === "i") return `*${inside}*`;
    if (tag === "br") return "\n";
    if (tag === "a" || tag === "Link" || tag === "TextLink") return `[${inside}](${said(attribute(node, "href"))})`;
    return inside;
  };

  /** A list of the same few things for each row, written where the page draws it from. */
  const rows = (name: string): string | undefined => {
    const node = declared.get(name);
    if (!node || !ts.isVariableDeclaration(node) || !node.initializer || !ts.isArrayLiteralExpression(node.initializer)) return;
    const list = node.initializer.elements;
    if (!list.length || !list.every((each) => ts.isArrayLiteralExpression(each) && each.elements.every((one) => ts.isStringLiteral(one) || ts.isNumericLiteral(one)))) return;
    const type = node.type && ts.isArrayTypeNode(node.type) && ts.isTupleTypeNode(node.type.elementType) ? node.type.elementType.elements : [];
    const head = type.map((each) => (ts.isNamedTupleMember(each) ? each.name.text : ""));
    return table(head.length ? head : (list[0] as ts.ArrayLiteralExpression).elements.map(() => ""), list.map((each) => (each as ts.ArrayLiteralExpression).elements.map(said)));
  };

  const seen = new Set<string>();
  /** Everything worth reading in a part of the page, in order. */
  const blocks = (node: ts.Node | undefined): string[] => {
    if (!node) return [];
    const tag = opening(node)?.tagName.getText();
    if (tag === "p") return [said(node).trim()];
    if (tag === "h3") return [`### ${said(node).trim()}`];
    if (tag === "ul" || tag === "ol") return [(ts.isJsxElement(node) ? node.children : []).filter((each) => opening(each)?.tagName.getText() === "li").map((each, at) => `${tag === "ol" ? `${at + 1}.` : "-"} ${said(each).trim()}`).join("\n")].filter(Boolean);
    if (tag === "CodeCard" || tag === "Code") {
      const from = snippets.get(attribute(node, "snippet")?.getText() ?? "");
      if (!from || !existsSync(from)) return [];
      return [fence(readFileSync(from, "utf8"), languages[basename(from).split(".")[1]] ?? "", said(attribute(node, "title")))];
    }
    if (tag === "Notice") return [`> **${said(attribute(node, "title"))}** ${said(node).trim()}`];
    if (tag === "Facts") {
      const items = attribute(node, "items");
      if (items && ts.isArrayLiteralExpression(items)) return [items.elements.filter(ts.isObjectLiteralExpression).map((each) => {
        const of = (name: string) => said(each.properties.filter(ts.isPropertyAssignment).find((one) => one.name.getText() === name)?.initializer);
        return `- \`${of("label")}\`: ${of("value")}`;
      }).join("\n")];
    }
    const found: string[] = [];
    // A part of the page that's written further down in the file, or a list it's drawn from.
    const reach = (name: string) => {
      if (seen.has(name)) return;
      const listed = rows(name);
      const part = declared.get(name);
      if (listed) {
        seen.add(name);
        found.push(listed);
      } else if (part && /^[A-Z]/.test(name)) {
        seen.add(name);
        found.push(...blocks(part));
      }
    };
    if (tag && /^[A-Z]/.test(tag)) reach(tag);
    ts.forEachChild(node, (child) => {
      if (ts.isIdentifier(child)) reach(child.text);
      else found.push(...blocks(child));
    });
    return found;
  };

  const prose: Prose = { name: "", lead: "", sections: [] };
  (function walk(node: ts.Node) {
    const tag = opening(node)?.tagName.getText();
    if (tag === "Title") {
      prose.name = said(attribute(node, "name"));
      prose.lead = (ts.isJsxElement(node) ? node.children.map(said).join("") : "").trim();
      return;
    }
    if (tag === "Section") {
      const text = [...(ts.isJsxElement(node) ? node.children.flatMap(blocks) : []), ...blocks(attribute(node, "figure"))].filter(Boolean).join("\n\n");
      prose.sections.push({ id: said(attribute(node, "id")), title: said(attribute(node, "title")), text });
      return;
    }
    ts.forEachChild(node, walk);
  })(source);
  return prose;
}
