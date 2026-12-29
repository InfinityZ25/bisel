import { Card, ChartHeader, Delta, LineChart, Segmented, Ticker } from "@bisel/react";
import { useState } from "react";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const back = (days: number) => day.format(Date.UTC(2026, 11, 18 - days));
/** What was in the bank each day, up to 18 December. */
const balance = Array.from({ length: 180 }, (_, index) => Math.round(18200 + index * 46 + Math.sin(index / 19) * 2600 + Math.sin(index / 5.3) * 1150 + Math.sin(index * 1.7) * 420 + Math.sin(index * 2.9) * 260));
const periods = { week: 7, month: 30, half: 180 };
const money = (value: number) => `$${value.toLocaleString("en-US")}`;

/** One line, close up. Point at it to read a day. Press and drag to pick out a stretch, and the card says how much it changed: with a finger, use two. Another period turns this line into the next. */
export function Balance() {
  const [period, setPeriod] = useState<keyof typeof periods>("month");
  const [read, setRead] = useState<number | null>(null);
  const days = periods[period];
  const shown = balance.slice(-days);
  const now = shown[read ?? days - 1];
  return (
    <Card className="w-full">
      <ChartHeader
        title={read === null ? "In the bank" : `In the bank, ${back(days - 1 - read)}`}
        value={<Ticker>{money(now)}</Ticker>}
        note={<Delta value={now / shown[0] - 1}>since {back(days - 1)}</Delta>}
        actions={<Segmented size="sm" label="Period" value={period} onValueChange={setPeriod} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "half", label: "6 months" }]} />}
      />
      <LineChart
        label={`What was in the bank each day since ${back(days - 1)}.`}
        zero={false}
        height={220}
        series={[{ name: "Balance" }]}
        data={shown.map((value, index) => ({ label: back(days - 1 - index), values: [value] }))}
        format={money}
        onRead={(reading) => setRead(reading ? reading.at : null)}
      />
    </Card>
  );
}

const weeks = ["5 Oct", "12 Oct", "19 Oct", "26 Oct", "2 Nov", "9 Nov", "16 Nov", "23 Nov", "30 Nov", "7 Dec", "14 Dec"];
const makers = { Maren: [22, 26, 25, 31, 34, 30, 36, 38, 35, 41, 44], Tomás: [30, 28, 31, 27, 29, 33, 28, 26, 30, 27, 29], Ines: [8, 10, 9, 14, 13, 17, 16, 15, 19, 18, 21] };

/** Three that matter the same. The highlight and the third are the main colour turned round the wheel, so they go together in any theme, and each is lighter or darker than the rest for whoever can’t tell them by hue. */
export function Three() {
  return (
    <LineChart
      className="w-full"
      label="Hours each person spent at the bench, week by week since October."
      series={[{ name: "Maren" }, { name: "Tomás", tone: "highlight" }, { name: "Ines", tone: "third" }]}
      data={weeks.map((label, index) => ({ label, values: [makers.Maren[index], makers.Tomás[index], makers.Ines[index]] }))}
      format={(value) => `${value} h`}
    />
  );
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const work = {
  hours: { bench: [212, 198, 240, 262, 251, 284, 236, 140, 268, 290, 312, null], last: [190, 184, 215, 228, 236, 240, 221, 128, 239, 251, 262, 244], expected: 296 },
  jobs: { bench: [6, 5, 8, 9, 8, 11, 9, 4, 10, 12, 13, null], last: [7, 6, 6, 8, 9, 8, 8, 5, 8, 9, 10, 9], expected: 11 },
};

/** This year against the last, with a limit to stay under. Each line is named where it ends, so there's no key to look up, and what hasn't happened yet is dashed. */
export function Compared() {
  const [of, setOf] = useState<keyof typeof work>("hours");
  const { bench, last, expected } = work[of];
  return (
    <div className="grid w-full gap-5">
      <Segmented className="justify-self-start" label="What to count" value={of} onValueChange={setOf} options={[{ value: "hours", label: "Hours" }, { value: "jobs", label: "Jobs" }]} />
      <LineChart
        label={`${of === "hours" ? "Hours at the bench" : "Jobs finished"} each month of 2026, beside 2025.`}
        series={[{ name: "2026" }, { name: "2025" }, { name: "Expected", tone: "estimate" }]}
        baseline={of === "hours" ? { value: 330, label: "All four benches full, 330" } : undefined}
        data={months.map((label, index) => ({ label, values: [bench[index], last[index], index < 10 ? null : index === 10 ? bench[10] : expected] }))}
      />
    </div>
  );
}

/** A day nobody measured is a gap, not a zero. A reading with nothing on either side is still there, as a dot. */
export function Gaps() {
  const readings = [46, 47, 49, 52, null, null, 55, 54, 51, 50, null, 48, null, 47, 45, 46, 48, 49];
  return (
    <LineChart
      className="w-full max-w-md"
      label="Humidity in the timber store over eighteen days of December, between 45 and 55 per cent, with four days missing."
      height={150}
      zero={false}
      series={[{ name: "Humidity" }]}
      data={readings.map((value, index) => ({ label: String(index + 1), values: [value] }))}
      format={(value) => `${value} %`}
    />
  );
}
