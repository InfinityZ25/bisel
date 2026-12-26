/*
 * Going round it alone: the clock starts at the line, with the car already
 * going, and whoever was quickest before goes round with you. A lap is kept as
 * where the car was every fifth of a second, which is as little as it takes to
 * see it drive again.
 */
import { byItself, line, step, type Hand, type Race } from "./race.js";
import type { RideId } from "./rides.js";
import { along, lay, placeAt, planOf, turned, type Road, type RoadId } from "./road.js";

/** So far along and so far to the side, one after the other: in tenths of a metre. */
export type Path = number[];
export const EVERY = 0.2;
/** How far before the line it sets off. */
export const RUN = 90;

/** Nobody has been round quicker than Nan. This is how she does it, in a single-seater. */
export const NAN: Hand = { skill: 0.88, off: 0, bold: 0 };

/** One car, a little before the line, and as many laps as it likes. */
export function alone(road: Road, who: string, ride?: RideId): Race {
  const race = line(road, [who], null, [ride]);
  const [car] = race.cars;
  const { x, y, z, heading } = placeAt(road, -RUN, along(road, road.line, -RUN));
  Object.assign(car, { x, y, z, heading, at: -RUN, side: along(road, road.line, -RUN), near: Math.round((road.long - RUN) / road.step) % road.count });
  return race;
}

/** Writes down where a car is, for as long as it's asked to. */
export function pen() {
  let [path, next] = [[] as Path, 0];
  return {
    begin: () => void ([path, next] = [[], 0]),
    /** `since` is how long this lap has been going on, and `at` how far round it is. */
    write(since: number, at: number, side: number) {
      while (since >= next) {
        path.push(Math.round(at * 10), Math.round(side * 10));
        next += EVERY;
      }
    },
    end: () => path,
  };
}
/** Where they were that long after the line, or null once they were over it. */
export function follow(road: Road, path: Path, since: number) {
  const place = Math.max(0, since / EVERY);
  const index = Math.floor(place);
  if (index * 2 + 3 >= path.length) return null;
  const share = place - index;
  const [at, side, next, aside] = [0, 1, 2, 3].map((each) => path[index * 2 + each] / 10);
  const here = placeAt(road, at + (next - at) * share, side + (aside - side) * share);
  // It looks where it's going, which isn't quite where the road is.
  return { ...here, heading: here.heading + turned(Math.atan2(aside - side, Math.max(1, next - at))), at: at + (next - at) * share };
}

/** Somebody's second lap, driven here and now and written down. It takes a blink. */
export function drive(id: RoadId, hand = NAN, ride?: RideId): { time: number; path: Path } {
  const road = lay(planOf(id)!);
  const race = alone(road, "nan", ride);
  const [car] = race.cars;
  const { begin, write, end } = pen();
  let since: number | null = null;
  while (race.clock < 200) {
    const said = step(race, () => byItself(race, car, hand));
    if (since === null && car.at >= 0) car.since = since = race.clock;
    const lap = said.find(({ type }) => type === "lap");
    if (lap?.type === "lap") {
      if (car.laps.length === 2) return { time: lap.time, path: end() };
      begin();
    }
    if (car.laps.length === 1) write(race.clock - car.since, car.at - road.long, car.side);
  }
  return { time: Infinity, path: [] };
}
