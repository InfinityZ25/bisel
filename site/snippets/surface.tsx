import "@bisel/react/loud.css";
import { Beam, Lit, LitGroup, Surface } from "@bisel/react";

export const Order = ({ sent }: { sent: boolean }) => (
  <LitGroup className="grid gap-4">
    <Lit height={2} className="p-6">
      Quote for the bookcase
      <Beam watch={sent} />
    </Lit>
    <Surface material="metal" tint="oklch(0.76 0.12 78)" className="p-6">
      Bench 12
    </Surface>
  </LitGroup>
);
