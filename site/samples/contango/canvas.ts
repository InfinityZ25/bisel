/*
 * The desk draws its orders, its tape and its ladder itself, with what Bisel's
 * charts draw with. That isn't in the package: it may change from one version
 * to the next. An app of yours would bring its own canvas, or ask for this.
 */
export { bead, dashes, hairline, words } from "../../../src/lib/plot/draw.js";
export { askMove } from "../../../src/lib/plot/frame.js";
export { type Ink, onTheme } from "../../../src/lib/plot/ink.js";
export { placeAt, timeAt } from "../../../src/lib/plot/market/market.js";
export { createStage, type Draw, type Layer, type Stage, type StageOptions } from "../../../src/lib/plot/stage.js";
export { PlotTable } from "../../../src/lib/plot/table.js";
export { widthOf } from "../../../src/lib/plot/widths.js";
export { reword } from "../../../src/lib/reword.js";
export { blend } from "../../../src/lib/tone.js";
