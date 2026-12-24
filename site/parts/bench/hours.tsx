import { Compared } from "../../demos/chart.js";
import { useTheme } from "../../theme.js";
import { ThemePanel } from "../theme-panel.js";
import { MaterialTiles, Sun, sunName } from "../theme-tiles.js";
import { Cell } from "./cell.js";

export function Hours() {
  const theme = useTheme();
  return (
    <>
      <div className="flex lg:col-span-8"><Compared /></div>
      <Cell className="p-5 lg:col-span-4"><h3 className="mb-4 text-title font-semibold text-ink">Make it yours</h3><ThemePanel colour /></Cell>
      <Cell className="p-5 lg:col-span-8">
        <h3 className="mb-4 text-title font-semibold text-ink">What it’s made of</h3>
        <MaterialTiles theme={theme} row low />
      </Cell>
      <Cell className="p-5 lg:col-span-4">
        <div className="mb-4 flex items-baseline justify-between"><h3 className="text-title font-semibold text-ink">Where the light is</h3><span className="text-small text-ink-3">{sunName(theme.sun)}</span></div>
        <Sun theme={theme} low />
      </Cell>
    </>
  );
}
