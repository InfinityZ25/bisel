/* Who to ring. Four people, large enough to press on a bumpy road. */
import { Avatar, IconButton } from "@bisel/react";
import { Phone, PhoneOff } from "lucide-react";

import { calls, excuse, people, someone, useCalls } from "../calls.js";
import { useTime } from "../clock.js";
import { useReadings } from "../world.js";
import { PanelHead } from "./head.js";

export default function PeoplePanel() {
  const { call, log } = useCalls();
  const { minutes } = useReadings();
  const arrives = useTime(minutes);
  return (
    <div className="volta-stack">
      <PanelHead title="People">{call ? `${call.stage === "talking" ? "Talking to" : call.stage === "calling" ? "Ringing" : "It’s"} ${someone(call.who).name}` : "Hands on the wheel, all the same"}</PanelHead>
      <ul className="volta-right volta-everyone well grid gap-2 p-2">
        {people.map(({ id, name, about }) => {
          const on = call?.who === id;
          return (
            <li key={id} className="volta-person edge">
              <Avatar name={name} size="lg" decorative />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-title font-semibold">{name}</span>
                <span className="block truncate text-small text-ink-3">{on && call.line ? call.line : log.find(({ who }) => who === id)?.what ?? about}</span>
              </span>
              <IconButton size="lg" variant={on ? "danger" : "secondary"} label={on ? "Hang up" : `Ring ${name}`} disabled={Boolean(call) && !on} onClick={() => (on ? calls.hangUp() : calls.ring(id))}>{on ? <PhoneOff aria-hidden /> : <Phone aria-hidden />}</IconButton>
            </li>
          );
        })}
      </ul>
      <div className="volta-back">
        <p className="text-small text-balance text-ink-3">Someone rings and you’d rather drive? It writes back for you:</p>
        <p className="volta-bubble tabular-nums">{excuse(arrives || "some point")}</p>
      </div>
    </div>
  );
}
