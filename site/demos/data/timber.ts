import { bell, once, seeded } from "./random.js";

const DAY = 86_400_000;
/** What a cubic metre has cost on each working day for ten years, in dollars. */
export const timbers = ["Oak", "Walnut", "Ash", "Alder", "Pine"];
const starts = [1240, 2650, 780, 540, 210];
const yearly = [0.052, 0.034, 0.018, 0.071, 0.045];
const loose = [0.0065, 0.0058, 0.0072, 0.0081, 0.0125];
/** The spring when the ports were shut, and what came after. */
export const SHUT = Date.UTC(2020, 2, 16);

export const timber = once(() => {
  const times: number[] = [];
  for (let at = Date.UTC(2016, 11, 1); at <= Date.UTC(2026, 11, 18); at += DAY) if (new Date(at).getUTCDay() % 6) times.push(at);
  const market = bell(seeded(515));
  const together = times.map(() => market() * 0.0042);
  const values = timbers.map((_, wood) => {
    const own = bell(seeded(3301 + wood * 101));
    let price = starts[wood];
    // Some feel a shortage more than others: pine went up fourfold and came most of the way back.
    const [up, down] = [[0.35, 0.12], [0.16, 0.02], [0.3, 0.22], [0.42, 0.05], [1.15, 0.86]][wood];
    return times.map((at, index) => {
      const since = (at - SHUT) / DAY;
      const push = since < 0 ? 0 : since < 40 ? -0.0028 : since > 90 && since < 420 ? up / 235 : since > 440 && since < 900 ? -down / 328 : 0;
      price *= Math.exp(yearly[wood] / 261 + push + together[index] + own() * loose[wood]);
      return Math.round(price * 100) / 100;
    });
  });
  return { times, values };
});
