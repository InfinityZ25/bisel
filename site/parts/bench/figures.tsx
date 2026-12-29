import { Delta, Stat, StatGrid } from "@bisel/react";

export function Figures() {
  return (
    <StatGrid className="lg:col-span-12">
      <Stat label="Quoted in December" value="$18,420" note={<Delta value={0.124}>on November</Delta>} />
      <Stat label="Hours at the bench" value={312} note={<Delta value={-0.041}>on November</Delta>} />
      <Stat label="Late jobs" value={2} note={<Delta value={-0.5} lowerIsBetter>on November</Delta>} />
    </StatGrid>
  );
}
