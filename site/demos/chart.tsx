import { BarChart, Card, ChartHeader, Delta, Segmented, Sparkline, Ticker, ToggleButton } from "@bisel/react";
import { useState } from "react";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const work = {
  delivered: { now: [7100, 6600, 7900, 9200, 8100, 9900, 8300, 5100, 9700, 11200, 12400, null], last: [6200, 5400, 7100, 8000, 7600, 9100, 6900, 4200, 8800, 9400, 10100, 8700], expected: 10900 },
  quoted: { now: [14200, 9800, 16400, 12700, 15900, 11300, 9400, 6200, 17800, 21500, 16900, null], last: [11800, 12100, 13400, 14900, 12200, 10800, 8100, 7300, 14600, 16200, 17400, 9900], expected: 12300 },
};
const money = (value: number) => `$${value.toLocaleString("en-US")}`;
const sum = (values: (number | null)[]) => values.reduce<number>((total, value) => total + (value ?? 0), 0);

/** This year against the last. One series carries the story in colour; what it's compared with is grey; what hasn't happened yet is hatched, so the difference never rests on hue. Point at a month, or use the arrows. Other figures take the bars from where they are. */
export function Compared() {
  const [of, setOf] = useState<keyof typeof work>("delivered");
  const [half, setHalf] = useState(false);
  const { now, last, expected } = work[of];
  const from = half ? 6 : 0;
  const total = sum(now.slice(from));
  return (
    <Card className="w-full">
      <ChartHeader
        title={half ? "July to November" : "January to November"}
        value={<Ticker>{money(total)}</Ticker>}
        note={<Delta value={total / sum(last.slice(from, 11)) - 1}>on 2025</Delta>}
        actions={
          <div className="flex flex-wrap gap-2">
            <ToggleButton size="sm" pressed={half} onPressedChange={setHalf}>Second half</ToggleButton>
            <Segmented size="sm" label="What to count" value={of} onValueChange={setOf} options={[{ value: "delivered", label: "Delivered" }, { value: "quoted", label: "Quoted" }]} />
          </div>
        }
      />
      <BarChart
        label={`Work ${of} each month of 2026 beside 2025, with December expected at ${money(expected)}.`}
        series={[{ name: "2026" }, { name: "Expected", tone: "estimate" }, { name: "2025", tone: "muted" }]}
        data={months.map((label, index) => ({ label, values: [now[index], index === 11 ? expected : null, last[index]] })).slice(from)}
        height={240}
        format={money}
      />
    </Card>
  );
}

const pieces = { quoted: [-5, 8, 3, -1], again: [4, 2, -3, 6] };

/** Few bars can print their values. Below zero works too, and a bar can go from one side to the other. */
export function Values() {
  const [round, setRound] = useState<keyof typeof pieces>("quoted");
  return (
    <div className="grid w-full max-w-md gap-4">
      <Segmented className="justify-self-start" label="Which year" value={round} onValueChange={setRound} options={[{ value: "again", label: "2025" }, { value: "quoted", label: "2026" }]} />
      <BarChart
        label="Hours over or under what was quoted, by piece."
        height={170}
        values
        series={[{ name: "Hours" }]}
        data={["Table", "Bookcase", "Desk", "Bench"].map((label, index) => ({ label, values: [pieces[round][index]] }))}
        format={(value) => (value > 0 ? `+${value}` : String(value).replace("-", "−"))}
      />
    </div>
  );
}

/** Parts of a whole, on top of each other. */
export function Stacked() {
  return (
    <BarChart
      className="w-full max-w-md"
      label="Hours each week, split between the bench and the office."
      height={160}
      stacked
      series={[{ name: "Bench" }, { name: "Office" }]}
      data={["W45", "W46", "W47", "W48", "W49", "W50"].map((label, index) => ({ label, values: [[62, 71, 68, 80, 74, 77][index], [14, 11, 16, 9, 13, 12][index]] }))}
    />
  );
}

const enquiries = [3, 2, 4, 3, 5, 3, 4, 6, 4, 5, 7, 6];

/** A figure's recent past, the size of a word. Point along it to read each value. */
export function Line() {
  return <p className="flex items-center gap-3 text-ink-2">Enquiries this quarter <Sparkline label="Rising since October" values={enquiries} labels={enquiries.map((_, index) => `W${39 + index}`)} /> <span className="font-semibold text-ink">52</span></p>;
}
