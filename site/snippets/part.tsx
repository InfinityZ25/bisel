import { Button } from "@bisel/react";

/* bisel-theme makes the colours follow the knobs set here. */
export function Harvest() {
  return (
    <div className="bisel-theme" style={{ "--bisel-hue": 60 } as React.CSSProperties}>
      <Button variant="primary">Amber, only here</Button>
    </div>
  );
}
