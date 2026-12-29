import { Card, ChartHeader, Web } from "@bisel/react";

import { DISHES_IN_ALL, ingredients, KINDS, together } from "./data/kitchen.js";
import { modules, PARTS } from "./data/modules.js";

const times = (dishes: number) => (dishes === 1 ? "1 dish" : `${dishes} dishes`);

/** What goes with what: two things are tied when they’ve been in the same dish, and the more often the closer they stand. Nobody told it that puddings are one end and fish the other. Press strawberry and then anchovy: it finds the shortest way from one to the other. */
export function Kitchen() {
  return (
    <Card className="w-full">
      <ChartHeader title={`${DISHES_IN_ALL} dishes`} value="What goes with what?" />
      <Web label="Sixty-six ingredients, tied where they’ve been in the same dish. Sweet things stand together at one end and what goes with fish at the other, with butter, egg and lemon between them." nodes={ingredients} links={together} kinds={KINDS} format={times} labels={22} height={520} />
    </Card>
  );
}

/** Six hundred files of an app and which uses which. Each part keeps to itself, as it should. One file of the accounts is kept here, and it reaches into the stock seven times: that’s why nobody can change either without the other. Let go of it to see them all. */
export function Modules() {
  const { nodes, links } = modules();
  return (
    <Card className="w-full">
      <ChartHeader title="Six hundred files" value="Which of them shouldn’t know each other?" />
      <Web label="Six hundred files in six parts, tied where one uses another. The parts stand apart, but accounts/audit is tied to seven files of the stock." nodes={nodes} links={links} kinds={PARTS} defaultKept={["accounts/audit"]} labels={10} height={520} />
    </Card>
  );
}
