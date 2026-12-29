import { ConfirmDialog } from "@bisel/react";

import { clock } from "./clock.js";
import { inTheAir, type Day } from "./day.js";
import type { Rocket } from "./rockets.js";

/** There's one pad. Whoever wants another on it is asked once what's to become of the one they have. */
export default function Instead({ day, rocket, onClose, onGo }: { day: Day; rocket: Rocket; onClose: () => void; onGo: () => void }) {
  const up = inTheAir(day);
  const { name } = day.rocket;
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      tone={up ? "danger" : "default"}
      title={up ? `${name} is still up there.` : `${name} is still on the pad.`}
      description={`It’s at ${clock(day.time)}. ${up ? "It’s ended where it is, and written down as that." : "It’s scrubbed, and written down as that."}`}
      confirmLabel={`${up ? "End it" : "Scrub it"}, roll out ${rocket.id === day.rocket.id ? "another" : rocket.name}`}
      cancelLabel="Keep it"
      onConfirm={onGo}
    />
  );
}
