import { Button } from "@bisel/react";
import { UserPlus } from "lucide-react";

import { Face } from "./face.js";
import { ask, takeBack, useParty } from "./party.js";
import type { Friend } from "./people.js";

/** Somebody is playing the one the light is on. What they're doing, and whether they'd like to do it together. */
export function Company({ friend }: { friend: Friend }) {
  const party = useParty();
  const { id, name, face, doing } = friend;
  const [first] = name.split(" ");
  const [inside, asked, answer] = [party.among.includes(id), party.asked.includes(id), party.answers[id]];
  return (
    <aside key={id} aria-label={`${first} is playing this`} className="con-company">
      <Face look={face} />
      <div className="min-w-0">
        <p><b>{first}</b> {inside ? "is in your party" : asked ? "is thinking about it" : answer ? "says" : "is in there now"}</p>
        <p>{answer && !asked ? `“${answer}”` : `${doing}.`}</p>
        {!inside && (asked
          ? <Button loading aria-label={`Waiting for ${first}. Never mind`} onClick={() => takeBack(id)}>Asked</Button>
          : <Button icon={<UserPlus aria-hidden />} onClick={() => ask(id)}>Ask {first} along</Button>)}
      </div>
    </aside>
  );
}
