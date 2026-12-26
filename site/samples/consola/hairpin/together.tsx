/* Several in front of one screen: who sits where and with what, a piece of the picture for each, and what each of them presses. */
import { Hand, Keyboard, Plus, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { PadKey, type PadThere } from "../../../parts/pad/pad.js";
import { Face } from "../face.js";
import { PadSign } from "../front.js";
import { playerOf, type PlayerId } from "../people.js";
import type { Shape } from "./panes.js";
import type { Driver, View } from "./play.js";
import { LAPS } from "./race.js";
import { Portrait } from "./garage.js";
import { nextRide, rideOf, type RideId } from "./rides.js";
import { more, MOST, other, stand, type Device, type Seat } from "./seats.js";
import { coatOf, hues, people, places } from "./who.js";

/** What somebody has in their hands, as a picture and in a word. Of several pads each has its number. */
function heldOf(on: Device, pads: readonly PadThere[]) {
  if (typeof on !== "number") return { arrows: { Icon: Keyboard, short: "Arrows", long: "the arrow keys" }, letters: { Icon: Keyboard, short: "W A S D", long: "the letters W, A, S and D" }, finger: { Icon: Hand, short: "Touch", long: "a finger" } }[on];
  const number = pads.length > 1 ? ` ${pads.findIndex(({ index }) => index === on) + 1}` : "";
  return { Icon: PadSign, short: number.trim(), long: `controller${number}` };
}

/** Who's on the sofa, and what each of them drives. A press on a face is somebody else, one on a car is another car, and whoever has another controller sits down by pressing a button on it. */
export function Sofa({ seats, pads, devices, rideFor, onRide, onSeats }: { rideFor: (who: PlayerId) => RideId; onRide: (who: PlayerId, ride: RideId) => void; seats: readonly Seat[]; pads: readonly PadThere[]; /** All there is to drive with. */ devices: readonly Device[]; onSeats: (seats: Seat[]) => void }) {
  const next = devices.find((each) => !seats.some(({ on }) => on === each));
  const free = MOST - seats.length;
  return (
    <ul aria-label="Who’s playing" className="hai-sofa">
      {seats.map(({ who, on }) => {
        const { name, face } = playerOf(who);
        const { Icon, short, long } = heldOf(on, pads);
        return (
          <li key={String(on)}>
            <button type="button" aria-label={`${name}, with ${long}. Be somebody else`} onClick={() => onSeats(other(seats, on))} className="hai-seat raised press focus-ring">
              <Face key={who} look={face} size={44} className="hai-sat" />
              <b>{name}</b>
              <span><Icon aria-hidden />{short}</span>
            </button>
            <button type="button" aria-label={`${name} drives the ${rideOf(rideFor(who)).name.toLowerCase()}. Drive something else`} onClick={() => onRide(who, nextRide(rideFor(who)))} className="hai-drives raised press focus-ring"><Portrait ride={rideFor(who)} coat={coatOf(who)} /></button>
            {seats.length > 2 && <button type="button" aria-label={`${name} isn’t playing`} onClick={() => onSeats(stand(seats, on))} className="hai-stand focus-ring"><i className="raised"><X aria-hidden /></i></button>}
          </li>
        );
      })}
      {free > 0 && (
        <li style={{ gridColumn: `span ${free}` }}>
          {seats.length > 1 && next !== undefined ? (
            <button type="button" aria-label={`One more, with ${heldOf(next, pads).long}`} onClick={() => onSeats(more(seats, devices))} className="hai-seat hai-seat-free press focus-ring"><Plus aria-hidden /><span>One more</span></button>
          ) : (
            <p className="hai-seat hai-seat-free">{seats.length < 2 ? <>It takes two. Connect a controller, and press a button on it.</> : free > 1 ? <>Another controller? Press a button on it.</> : <>Another? Press a button.</>}</p>
          )}
        </li>
      )}
    </ul>
  );
}

/** How it is for one of several. */
export type Stood = { place: number; lap: number; view: View; /** Over the line, while the others aren't yet. */ home: boolean; flash: { id: number; text: string; more: string } | null };

/** A piece of the picture for each, and what's said to them in it. What changes with every picture is written into it from outside. */
export function Panes({ shape, seats, stood, drivers, map, count }: { shape: Shape; seats: readonly Seat[]; stood: readonly Stood[]; /** Everybody on the road, whoever is playing last. */ drivers: readonly Driver[]; map: ReactNode; count: number }) {
  return (
    <div className="hai-panes" data-shape={shape} data-many={seats.length}>
      {seats.map(({ who }, index) => {
        const { place, lap, view, home, flash } = stood[index];
        const { name, face } = playerOf(who);
        return (
          <section key={who} aria-label={name} data-pane={index} className="hai-pane">
            <div className="hai-tags">
              {drivers.filter(({ id }) => id !== who).map(({ id, name, coat }, tag) => <span key={id} aria-hidden data-tag={tag} style={{ opacity: 0 }}><b style={{ "--hue": hues[coat] } as CSSProperties}><Face look={people[coat].face} size={20} />{name}</b></span>)}
            </div>
            {home ? <p className="hai-home"><Face look={face} size={52} /><b>{places[place - 1]}</b></p> : <div className="hai-board floating-surface">
              <Face look={face} size={30} />
              <p className="hai-place">{place}<small>{places[place - 1].slice(1)}</small></p>
              <div>
                <p className="hai-time" data-says="time">0:00.0</p>
                <p>Lap {Math.min(lap, LAPS)} of {LAPS}{view === "above" && <>, <span data-says="speed" className="hai-speed">0</span></>}</p>
                <span aria-hidden className="hai-charge"><i /></span>
              </div>
            </div>}
            {count > 0 && <p aria-hidden className="con-counting"><b key={count}>{count}</b></p>}
            <p className="hai-wrong" data-says="wrong" />
            {flash && !home && <p key={flash.id} className="hai-flash floating-surface"><b>{flash.text}</b><span>{flash.more}</span></p>}
                      </section>
        );
      })}
      {shape === "quarters" && seats.length === 3 ? <div className="hai-pane hai-spare">{map}</div> : map && <div className="hai-middle">{map}</div>}
    </div>
  );
}

/** What each of them presses, on the face of the machine. */
export function Pressed({ seats, pads }: { seats: readonly Seat[]; pads: readonly PadThere[] }) {
  return (
    <ul data-many={seats.length} className="hai-pressed">
      {seats.map(({ who, on }) => {
        const { name, face } = playerOf(who);
        const marks = pads.find(({ index }) => index === on)?.marks;
        const [push, brake]: ReactNode[] = on === "arrows" ? ["Enter", "↓"] : on === "letters" ? ["Space", "S"] : [<PadKey name="A" marks={marks} />, <PadKey name="LT" marks={marks} />];
        const key = (each: ReactNode, word: string) => <span className="con-hint"><kbd data-pad={typeof on === "number" || undefined}>{each}</kbd>{word}</span>;
        return (
          <li key={who}>
            <Face look={face} size={36} />
            <b>{name}</b>
            <span className="hai-keys">{key(push, "Push")}{key(brake, "Brake")}</span>
          </li>
        );
      })}
    </ul>
  );
}
