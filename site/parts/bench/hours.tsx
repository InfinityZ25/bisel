import { Compared } from "../../demos/chart.js";
import { ThemePanel } from "../theme-panel.js";
import { Cell } from "./cell.js";

export function Hours() {
  return (
    <>
      <div className="flex lg:col-span-8"><Compared /></div>
      <Cell className="p-5 lg:col-span-4"><h3 className="mb-4 text-title font-semibold text-ink">Make it yours</h3><ThemePanel /></Cell>
    </>
  );
}
