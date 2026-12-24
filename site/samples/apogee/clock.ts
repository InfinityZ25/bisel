/** 84 → "1:24". */
export const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
/**
 * The count as the room says it, from the seconds since it left: before that
 * they're negative. A second isn't over until it's over, so before leaving it's
 * rounded up.
 */
export function clock(time: number) {
  const whole = time < 0 ? Math.ceil(-time - 1e-6) : Math.floor(time);
  const hours = Math.floor(whole / 3600);
  return `T${time < 0 && whole ? "−" : "+"}${hours ? `${hours}:${String(Math.floor((whole % 3600) / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}` : `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`}`;
}
const counts = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
export const whole = (value: number) => counts.format(value);
export const kilometres = (metres: number) => (metres < 20e3 ? (metres / 1000).toFixed(1) : whole(metres / 1000));
/** With its unit, and in metres while there aren't many of them. */
export const howHigh = (metres: number) => (metres < 950 ? `${whole(Math.max(0, Math.round(metres / 10) * 10))} m` : `${kilometres(metres)} km`);
