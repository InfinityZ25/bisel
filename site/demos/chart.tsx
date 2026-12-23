import { BarChart, Card, ChartHeader, Delta, Sparkline } from "bisel";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** This year against the last. One series carries the story in colour; what it's compared with is grey; what hasn't happened yet is hatched, so the difference never rests on hue. Point at a month, or use the arrows. */
export function Compared() {
  const last = [6200, 5400, 7100, 8000, 7600, 9100, 6900, 4200, 8800, 9400, 10100, 8700];
  const now = [7100, 6600, 7900, 9200, 8100, 9900, 8300, 5100, 9700, 11200, 12400];
  return (
    <Card className="w-full">
      <ChartHeader title="Work delivered, 2026" value="$95,500" note={<Delta value={0.153}>on the same months of 2025</Delta>} />
      <BarChart
        label="Work delivered each month: every month of 2026 so far is ahead of 2025, and December is expected at about $10,900."
        series={[{ name: "2026" }, { name: "Expected", tone: "estimate" }, { name: "2025", tone: "muted" }]}
        data={months.map((label, index) => ({ label, values: [now[index] ?? null, index === 11 ? 10900 : null, last[index]] }))}
        height={240}
        format={(value) => `$${value.toLocaleString("en-US")}`}
      />
    </Card>
  );
}

/** Few bars can print their values. Below zero works too. */
export function Values() {
  return (
    <BarChart
      className="w-full max-w-md"
      label="Hours over or under what was quoted, by piece."
      height={160}
      values
      series={[{ name: "Hours" }]}
      data={[{ label: "Table", values: [-5] }, { label: "Bookcase", values: [8] }, { label: "Desk", values: [3] }, { label: "Bench", values: [-1] }]}
      format={(value) => (value > 0 ? `+${value}` : String(value))}
    />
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

/** A figure's recent past, the size of a word. */
export function Line() {
  return <p className="flex items-center gap-3 text-ink-2">Enquiries this quarter <Sparkline label="Rising since October" values={[3, 2, 4, 3, 5, 3, 4, 6, 4, 5, 7, 6]} /> <span className="font-semibold text-ink">47</span></p>;
}
