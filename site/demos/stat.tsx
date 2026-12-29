import { Button, Delta, Sparkline, Stat, StatGrid } from "@bisel/react";
import { useState } from "react";

const months = [
  { of: "December", on: "on November", quoted: "$18,420", more: 0.124, hours: 312, harder: -0.041, late: 2, later: -0.5 },
  { of: "November", on: "on October", quoted: "$16,390", more: -0.082, hours: 325, harder: 0.063, late: 4, later: 0.333 },
  { of: "October", on: "on September", quoted: "$17,850", more: 0.057, hours: 306, harder: 0, late: 3, later: -0.25 },
];

/** One figure and its name. The arrow says which way it went; the colour, whether that's good. Another month rolls the figures over, and an arrow that changes its mind turns round. */
export function Grid() {
  const [at, setAt] = useState(0);
  const month = months[at];
  return (
    <div className="grid w-full gap-4">
      <StatGrid>
        <Stat label={`Quoted in ${month.of}`} value={month.quoted} note={<Delta value={month.more}>{month.on}</Delta>} />
        <Stat label="Hours at the bench" value={month.hours} note={<Delta value={month.harder}>{month.on}</Delta>} />
        <Stat label="Late jobs" value={month.late} note={<Delta value={month.later} lowerIsBetter>{month.on}</Delta>} />
      </StatGrid>
      <Button size="sm" className="justify-self-start" onClick={() => setAt((at + 1) % months.length)}>{at === months.length - 1 ? "Back to December" : "The month before"}</Button>
    </div>
  );
}

/** With its recent past beside it. */
export function WithSparkline() {
  return (
    <div className="w-full max-w-xs">
      <Stat label="Enquiries, 12 weeks" value="52" note={<Delta value={0.09} />} aside={<Sparkline label="Rising since October" values={[3, 2, 4, 3, 5, 3, 4, 6, 4, 5, 7, 6]} />} />
    </div>
  );
}

/** Figures that choose what the page shows. The mark slides from one to the next. */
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
