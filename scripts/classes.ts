/*
 * The sources name their styles as Tailwind does. What's published doesn't: each
 * of those names becomes one of its own, a letter or two after an underscore,
 * with its rule in a layer below Tailwind's utilities. So a class the reader puts
 * on a component always wins, which no script has to see to while the page runs,
 * and names said a hundred times are short.
 *
 * Names that begin with bisel- stay as they are: the styles and the code know
 * those by heart.
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { compile } from "@tailwindcss/node";
import ts from "typescript";

const src = resolve(import.meta.dirname, "../src");
const { SyntaxKind: K } = ts;
const PASSED_ON = new Set<ts.SyntaxKind>([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken]);
const EASINGS = new Set(["ease-in", "ease-out", "ease-in-out"]);
const LOOK = /^(?:cn|\w+\.classList\.\w+)$/;

/** Whether a string can only be class names: said in className, or to cn. */
function forClasses(node: ts.Node) {
  for (let [child, parent] = [node, node.parent]; parent; [child, parent] = [parent, parent.parent]) {
    if (ts.isJsxAttribute(parent) || ts.isPropertyAssignment(parent)) return /^(?:className|\w+ClassName)$/.test(parent.name.getText());
    if (ts.isCallExpression(parent)) return LOOK.test(parent.expression.getText());
    if (ts.isElementAccessExpression(parent) || ts.isFunctionLike(parent) || ts.isBlock(parent) || ts.isVariableDeclaration(parent)) return false;
    if (ts.isBinaryExpression(parent) && !PASSED_ON.has(parent.operatorToken.kind)) return false;
    if (ts.isConditionalExpression(parent) && parent.condition === child) return false;
  }
  return false;
}

/** Every string in a file, with the words in it and where they are. */
type Said = { words: { word: string; at: number }[]; sure: boolean; line: number };
function strings(text: string, file: string): Said[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
  const found: Said[] = [];
  (function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const start = node.getStart(source);
      const words = [...text.slice(start + 1, node.end - 1).replace(/\$\{$/, "  ").matchAll(/\S+/g)].map((each) => ({ word: each[0], at: start + 1 + each.index }));
      if (words.length) found.push({ words, sure: forClasses(node), line: source.getLineAndCharacterOfPosition(start).line + 1 });
    }
    ts.forEachChild(node, visit);
  })(source);
  return found;
}

/** The strings that are lists of classes, given which names there are. */
function lists(text: string, file: string, known: Set<string>) {
  return strings(text, file).filter(({ words, sure, line }) => {
    const named = words.filter(({ word }) => known.has(word)).length;
    if (sure) {
      const stray = words.find(({ word }) => !known.has(word) && !/^bisel-|^lucide/.test(word));
      if (stray) throw new Error(`${file}:${line}: there's no class called ${stray.word}.`);
      return true;
    }
    // Elsewhere a plain word alone may be anything, a key or a property. Several that are all classes aren't, nor is one like px-3.
    return named > 0 && named === words.length && (words.length > 1 || (/[-:[(]/.test(words[0].word) && !EASINGS.has(words[0].word)));
  });
}

const sources = () => (readdirSync(src, { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file)).sort().map((file) => ({ file, text: readFileSync(resolve(src, file), "utf8") }));
const unescaped = (name: string) => name.replace(/\\(?:([\da-f]{1,6}) ?|(.))/gi, (_, code, letter) => letter ?? String.fromCodePoint(parseInt(code, 16)));
const CLASS = /\.(?!\d)((?:\\[\da-f]{1,6} ?|\\.|[\w-])+)/gi;

async function styles(input: string, words: string[]) {
  const compiler = await compile(input, { base: resolve(src, "styles"), polyfills: 0, onDependency() {} });
  return compiler.build(words);
}
/** Everything but the tokens. The first rules are for elements, then what utilities can't say, then what the components are made of. */
const SHEET = `
@layer theme, base, components, utilities;
@layer components.bisel, components.bisel-own;
@import "tailwindcss/theme.css" theme(inline reference);
@reference "./theme.css";
@import "./base.css";
@import "./components.css";
@custom-variant over (&&);
@layer utilities { @tailwind utilities source(none); }`;

const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const MORE = `${LETTERS}0123456789`;
const short = (at: number) => `_${at < 52 ? LETTERS[at] : LETTERS[Math.floor((at - 52) / 62)] + MORE[(at - 52) % 62]}`;

/**
 * Reads the sources, and gives what's needed to publish them: `names`, from the
 * name in the sources to the one on the page, `rename` for the text of a file,
 * and `sheet`, the styles, for a stylesheet that also has the tokens. With
 * `long` they keep their names after a b:, to be read while developing.
 */
export async function classes({ long = false } = {}) {
  const files = sources();
  const said = new Set(files.flatMap(({ file, text }) => strings(text, file).flatMap(({ words }) => words.map(({ word }) => word))));
  const known = new Set<string>();
  for (const [, name] of (await styles(SHEET, [...said])).matchAll(CLASS)) if (said.has(unescaped(name))) known.add(unescaped(name));
  const times = new Map<string, number>();
  for (const { file, text } of files) for (const { words } of lists(text, file, known)) for (const { word } of words) if (!/^bisel-|^lucide/.test(word)) times.set(word, (times.get(word) ?? 0) + 1);
  const often = [...times].sort(([one, some], [other, more]) => more - some || (one < other ? -1 : 1)).map(([word]) => word);
  const names = new Map(often.map((word, at) => [word, long ? `b:${word}` : short(at)]));
  const css = (await styles(SHEET, often))
    .replace(/@layer components \{/g, "@layer components.bisel {")
    .replace(/@layer utilities \{/g, "@layer components.bisel-own {")
    .replace(CLASS, (all, name: string) => (names.has(unescaped(name)) ? `.${(long ? `b\\:${name}` : names.get(unescaped(name)))}` : all));
  return {
    names,
    sheet: css,
    rename(text: string, file: string) {
      let [out, from] = ["", 0];
      for (const { words } of lists(text, file, known))
        for (const { word, at } of words) {
          if (!names.has(word)) continue;
          out += text.slice(from, at) + names.get(word);
          from = at + word.length;
        }
      return out + text.slice(from);
    },
  };
}

if (import.meta.main) {
  const { names, sheet } = await classes();
  console.log(names.size, "names,", sheet.length, "bytes of styles");
}
