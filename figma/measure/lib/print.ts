/* A box to a line, so the tree can be read, searched and compared, and is still JSON. */
import type { Drawn, Measured } from "./types.ts";

function lines(node: Drawn, deep: string): string {
  const { children, ...own } = node;
  const said = JSON.stringify(own);
  if (!children) return deep + said;
  return `${deep}${said.slice(0, -1)},"children":[\n${children.map((each) => lines(each, `${deep} `)).join(",\n")}\n${deep}]}`;
}
const trees = (all: Drawn[]) => `[\n${all.map((each) => lines(each, " ")).join(",\n")}\n]`;

export function print({ tree, above, ...rest }: Measured): string {
  return `{\n${Object.entries(rest).map(([name, value]) => `${JSON.stringify(name)}: ${JSON.stringify(value)},`).join("\n")}\n"tree": ${trees(tree)}${above ? `,\n"above": ${trees(above)}` : ""}\n}\n`;
}
