import type { FlowLink } from "@bisel/react";

/** What flows in each hour of a day, in megawatts. Yours are a list like this for each. */
const day = Array.from({ length: 24 }, (_, hour): FlowLink[] => {
  const homes = 420 + 380 * Math.exp(-(((hour - 19) / 4) ** 2));
  const sun = 600 * Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const gas = Math.max(80, homes + 340 - sun);
  return [
    { from: "Gas", to: "Power stations", value: gas * 2 },
    { from: "Power stations", to: "The grid", value: gas },
    { from: "Power stations", to: "Lost", value: gas },
    { from: "Sun", to: "The grid", value: sun },
    { from: "The grid", to: "Homes", value: homes },
    { from: "The grid", to: "Smelter", value: 340 },
  ];
});
export const grid = () => day;
/** What goes in at the busiest hour, so that every hour is drawn on the same scale. */
export const busiest = () => Math.max(...day.map((links) => links.filter(({ from }) => from === "Gas" || from === "Sun").reduce((sum, { value }) => sum + value, 0)));
