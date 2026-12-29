import { Card, ChartHeader, Scatter } from "@bisel/react";
import { useEffect, useState } from "react";

import { address, apples, ENERGY, homes, stars, STARS, starName, USES } from "./data/clouds.js";

const euros = (value: number) => (value >= 999_500 ? `€${Number((value / 1e6).toFixed(2))}m` : value ? `€${Math.round(value / 1000)}k` : "€0");
const metres = (value: number, decimals = 0) => `${value.toFixed(decimals)} m²`;
const EMPTY = new Float32Array(0);
const WAITING = ["Sees the sea", "Built", "Walk to a station", "Lift"].map((name) => ({ name, values: EMPTY }));

/** Two hundred thousand homes for sale, and there’s a second cloud over the first. Take the lasso, draw round it, and it says what they have that the others haven’t. Then look at the three upright lines on the left, or hold Ctrl or Cmd and scroll until the fog comes apart into single front doors. */
export function Homes() {
  const [all, setAll] = useState<ReturnType<typeof homes> | null>(null);
  // Made once the page is there, since it takes a moment.
  useEffect(() => {
    const timer = setTimeout(() => setAll(homes()), 30);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Card className="w-full">
      <ChartHeader title="Homes for sale, 200,000 of them" value="Why do some cost twice as much?" />
      <Scatter
        label="Living space and price of 200,000 homes. The price grows with the space, and over the main cloud there is a second one of homes that cost about twice as much."
        x={all?.area ?? EMPTY}
        y={all?.price ?? EMPTY}
        xAxis={{ name: "Living space", format: metres, from: 0, to: 280 }}
        yAxis={{ name: "Asking price", format: euros, from: 0, to: 1_400_000 }}
        names={address}
        traits={all ? [
          { name: "Sees the sea", values: all.sea, names: ["no", "yes"] },
          { name: "Built", values: all.built, format: (value) => String(Math.round(value)) },
          { name: "Walk to a station", values: all.walk, format: (value) => `${Math.round(value)} min` },
          { name: "Lift", values: all.lift, names: ["no", "yes"] },
          { name: "Energy class", values: all.energy, names: ENERGY },
        ] : WAITING}
        fit
        defaultTool="lasso"
        height={460}
      />
    </Card>
  );
}

/** Ninety-six apples by how sweet and how sour they are, each as large as it grows. A few names stand where there’s room for them, and closer up there’s room for more. Press a kind to see only that one. */
export function Apples() {
  const { names, sweet, sour, weight, use, keeps } = apples();
  return (
    <Card className="w-full">
      <ChartHeader title="Ninety-six apples, by taste and weight" value="Sour ones are for the oven" />
      <Scatter
        label="How sweet and how sour 96 kinds of apple are. Those for baking are twice as sour as those to eat, and those for cider are the sweetest and the smallest."
        x={sweet}
        y={sour}
        size={weight}
        kind={use}
        kinds={USES}
        names={names}
        xAxis={{ name: "Sugar", format: (value, decimals = 1) => `${value.toFixed(decimals)}%` }}
        yAxis={{ name: "Acid, grams in a litre", format: (value, decimals = 1) => value.toFixed(decimals) }}
        traits={[{ name: "Weight", values: weight, format: (value) => `${Math.round(value)} g` }, { name: "Keeps for", values: keeps, format: (value) => `${Math.round(value)} weeks` }]}
        edges={false}
      />
    </Card>
  );
}

/** Forty-six thousand stars of one cluster, by their colour and by the light they give, where ours gives one. Both axes go by what they’re like and not by where they are, and still it’s a map: a long road where stars spend their lives, the giants they turn into, and at the bottom what’s left of them. */
export function Stars() {
  const { colour, light, kind } = stars();
  return (
    <Card className="w-full">
      <ChartHeader title="A cluster of 46,000 stars" value="The road, the giants and the embers" />
      <Scatter
        label="Colour and light of 46,000 stars. Most lie along a band from blue and bright to red and dim. Giants stand above its red end, and white dwarfs far below."
        x={colour}
        y={light}
        kind={kind}
        kinds={STARS}
        names={starName}
        labels={0}
        xAxis={{ name: "Colour, from blue to red" }}
        yAxis={{ name: "Light, where the Sun gives 1", log: true, format: (value) => (value >= 1 ? Math.round(value).toLocaleString("en") : String(Number(value.toPrecision(1)))) }}
      />
    </Card>
  );
}
