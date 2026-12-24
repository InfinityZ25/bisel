import type { Spot } from "../hands.js";
import type { Label } from "../labels.js";
import type { Layer } from "../stage.js";

/** What a chart asks of whatever draws on it by hand. The chart knows no more of it than this, so it can be fetched later or never. */
export type Drawer = {
  /** Over the prices, whenever the hand or the view has moved. */
  draw: (layer: Layer) => void;
  /** The words that go with it. */
  words: () => Label[];
  /** And over all of it, that high. */
  veil: (layer: Layer, height: number) => void;
  /** Whether a press here is its own, and not the chart's to be dragged by. `meant` is a mouse, or a finger that was held there first and isn't on its way down the page. */
  wants: (spot: Spot, event: PointerEvent, meant: boolean) => boolean;
  /** The hand is here, and holds nothing down. Gives back the pointer to show, when it isn't the chart's. */
  over: (spot: Spot) => string | undefined;
  stretch: (from: Spot, to: Spot, done: boolean) => void;
  tap: (spot: Spot) => void;
  key: (event: KeyboardEvent | React.KeyboardEvent) => boolean;
  /** Something is in hand: a tool, or a line half drawn. */
  readonly busy: boolean;
  /** One of them is chosen: a double click is about that and not about the view. */
  readonly holds: boolean;
};
