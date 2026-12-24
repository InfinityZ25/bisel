/* Where the charger is and what stands there. What it looks like is fetched when it's wanted: station.ts. */
import { baySide, type Road } from "../model/road.js";
import type { Eye } from "./view.js";

/** Metres from where the car stands to either end of the roof, how high it is, and how far it reaches to either side. */
export const ROOF = { from: -17, to: 15, up: 5.1, left: -4.3, right: 4.6, thick: 0.5 };
/** Metres along from the car to our post, and to its left. */
export const POST = { ahead: 3.1, left: -3.05, socket: 1.18 };

/** Whether any of it is near enough to be drawn. */
export const near = (road: Road, at: number) => at > road.charger.metres - 340 && at < road.charger.metres + 24;
/** Posts, for whoever puts things down in their order. */
export const postsOf = (road: Road) => [-15, -6, POST.ahead, 12].map((ahead) => ({ at: road.charger.metres + ahead, aside: baySide(road) + POST.left }));

/** The ring round the figure as it lies on the glass: its middle, and half of it across and down. The cable goes to the left of it. */
export const touched = (eye: Eye, z: number, radius: number) => {
  const lift = eye.focal * (eye.z - z);
  const [low, high] = [lift / Math.max(1.2, eye.behind - radius), lift / (eye.behind + radius)];
  return { x: eye.cx, y: eye.horizon + (low + high) / 2, across: (eye.focal * radius) / Math.sqrt(Math.max(1.2, eye.behind - radius) * (eye.behind + radius)), down: (low - high) / 2 };
};
