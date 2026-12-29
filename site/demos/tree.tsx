import { Tree, type TreeNode } from "@bisel/react";

const nodes: TreeNode[] = [
  {
    id: "drawings",
    name: "Drawings",
    aside: 3,
    children: [
      { id: "table", name: "Alder dining table", children: [{ id: "r4", name: "Revision 04.pdf", aside: "1.8 MB" }, { id: "r3", name: "Revision 03.pdf", aside: "1.7 MB" }] },
      { id: "desk", name: "Walnut desk.pdf", aside: "920 KB" },
    ],
  },
  { id: "photos", name: "Photos", children: "later" },
  { id: "cut", name: "Cut list.xlsx", aside: "25 KB" },
];

/** Stands in for your server. */
async function load(): Promise<TreeNode[]> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  return [{ id: "grain", name: "Grain, left board.heic", aside: "6.1 MB" }, { id: "glue", name: "Glue-up.jpg", aside: "2.4 MB" }];
}

/** Things inside things, with one tab stop. Right opens, left closes, letters jump. The photos are only fetched when their folder is opened. */
export function Files() {
  return (
    <div className="w-full max-w-sm rounded-card p-2 lifted">
      <Tree label="Files" nodes={nodes} load={load} defaultExpanded={["drawings", "table"]} />
    </div>
  );
}
