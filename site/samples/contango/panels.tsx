import { Button, EmptyState } from "@bisel/react";
import { Component, Suspense, lazy, type ReactNode } from "react";

import { Depth } from "./depth.js";
import { toChart } from "./dock-bar.js";
import { Held } from "./held.js";
import type { PanelId } from "./model/desk.js";
import { NewsPanel } from "./news.js";
import { Tape } from "./tape.js";
import { Ticket } from "./ticket.js";
import { Watch } from "./watch.js";

const Charts = lazy(() => import("./charts.js").then(({ Charts }) => ({ default: Charts })));
const Journal = lazy(() => import("./journal.js").then(({ Journal }) => ({ default: Journal })));
const WorthPanel = lazy(() => import("./worth.js").then(({ WorthPanel }) => ({ default: WorthPanel })));
const MarketMap = lazy(() => import("./map.js").then(({ MarketMap }) => ({ default: MarketMap })));
const Finder = lazy(() => import("./finder.js").then(({ Finder }) => ({ default: Finder })));

const all: Record<PanelId, () => ReactNode> = {
  chart: () => <Charts />,
  watch: () => <Watch />,
  depth: () => <Depth />,
  tape: () => <Tape />,
  ticket: () => <Ticket />,
  held: () => <Held />,
  journal: () => <Journal />,
  worth: () => <WorthPanel />,
  news: () => <NewsPanel onPick={toChart} />,
  map: () => <MarketMap onPick={toChart} />,
  find: () => <Finder onPick={toChart} />,
};
/** One panel that falls over doesn't take the desk with it. */
class Mend extends Component<{ children: ReactNode }, { fell: boolean }> {
  state = { fell: false };
  static getDerivedStateFromError = () => ({ fell: true });
  render() {
    if (!this.state.fell) return this.props.children;
    return <div className="grid h-full place-items-center overflow-y-auto"><EmptyState size="sm" title="This one fell over" action={<Button size="sm" onClick={() => this.setState({ fell: false })}>Set it up again</Button>}>Everything else is as it was, and so are your orders.</EmptyState></div>;
  }
}
export const Panel = ({ id }: { id: PanelId }) => <Mend><Suspense fallback={<div className="h-full bg-surface" />}>{all[id]()}</Suspense></Mend>;
