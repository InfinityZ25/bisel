import { Delta, Sparkline, Stat, StatGrid } from "bisel";
import { useState } from "react";

/** One figure and its name. The arrow says which way it went; the colour, whether that's good. */
export function Grid() {
  return (
    <StatGrid className="w-full">
      <Stat label="Quoted this month" value="$18,420" note={<Delta value={0.124}>on November</Delta>} />
      <Stat label="Hours at the bench" value="312" note={<Delta value={-0.041}>on November</Delta>} />
      <Stat label="Late jobs" value="2" note={<Delta value={-0.5} lowerIsBetter>on November</Delta>} />
    </StatGrid>
  );
}

/** With its recent past beside it. */
export function WithSparkline() {
  return (
    <div className="w-full max-w-xs">
      <Stat label="Enquiries, 12 weeks" value="47" note={<Delta value={0.09} />} aside={<Sparkline label="Rising since October" values={[3, 2, 4, 3, 5, 3, 4, 6, 4, 5, 7, 6]} />} />
    </div>
  );
}

/** Figures that choose what the page shows. */
export function Selectable() {
  const [shown, setShown] = useState("shop");
  return (
    <StatGrid className="w-full">
      <Stat label="Quoted" value="5" active={shown === "quoted"} onSelect={() => setShown("quoted")} />
      <Stat label="In the shop" value="8" active={shown === "shop"} onSelect={() => setShown("shop")} />
      <Stat label="To deliver" value="3" tone="warn" active={shown === "deliver"} onSelect={() => setShown("deliver")} />
    </StatGrid>
  );
}
