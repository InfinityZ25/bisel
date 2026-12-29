/* What there is to drive, as small pictures of the real ones in the colour of whoever would. */
import { Segmented } from "@bisel/react";
import { createContext, use, useEffect, useRef } from "react";

import { rideOf, rides, type RideId } from "./rides.js";

/** Has one of them drawn into a canvas, as soon as there's something to draw it with and every time it would look different. */
export const Draws = createContext<((canvas: HTMLCanvasElement, ride: RideId, coat: number) => void) | null>(null);

/** One of them, twice as fine as it's large. */
export function Portrait({ ride, coat }: { ride: RideId; coat: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = use(Draws);
  useEffect(() => draw?.(canvas.current!, ride, coat), [draw, ride, coat]);
  return <canvas ref={canvas} aria-hidden width={144} height={96} data-drawn={draw !== null || undefined} className="hai-portrait" />;
}

/** For somebody on their own: all of them in a row, and in a few words what the chosen one is good at. */
export function Garage({ ride, coat, onRide, onNear }: { ride: RideId; coat: number; onRide: (ride: RideId) => void; /** The light is on it, or a hand. */ onNear: () => void }) {
  const { name, about } = rideOf(ride);
  return (
    <div onFocus={onNear} className="hai-garage">
      <Segmented full label="What you drive" value={ride} onValueChange={onRide} options={rides.map(({ id, name, about }) => ({ value: id, name: `${name}. ${about}`, label: <Portrait ride={id} coat={coat} /> }))} className="hai-rides" />
      <p aria-hidden><b>{name}</b> {about}</p>
    </div>
  );
}
