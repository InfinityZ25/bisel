/* What people have at once. */
import { Overlaps } from "@bisel/react";

import { useCases } from "../cases.js";
import { SYMPTOMS } from "../model/illness.js";

export default function Illness({ height = "fill" }: { height?: number | "fill" }) {
  return <Overlaps className="miasma-view" label="Which symptoms people have at once. Cramps with fever, and vomiting with a headache, are together many times more often than chance gives." sets={SYMPTOMS} members="mask" from={useCases()} defaultOrder="surprise" least={6} height={height} />;
}
