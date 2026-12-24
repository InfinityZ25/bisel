/*
 * Where one stands to look at the bar. Distances are in metres: along the bar
 * from its collar outwards, up, and towards the wall. Pictures are in pixels.
 * Whatever draws the bar and whatever a finger does to it ask here.
 */
import { SLEEVE } from "./iron.js";

export type Point = readonly [x: number, y: number, z: number];
export type Spot = { x: number; y: number };
/** The box the bar is shown in, and where in it the middle is. */
export type Stage = { width: number; height: number };

const { sin, cos, hypot, min, max, PI } = Math;
/** Pixels from the edge of a phone to the end of the bar. */
const ROOM = 92;
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: Point): Point => {
  const long = hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};

export type Camera = {
  eye: Point;
  right: Point;
  up: Point;
  ahead: Point;
  /** Pixels for a metre a metre away. */
  zoom: number;
  middle: Spot;
  /** How far away what's being looked at is. */
  away: number;
};

/** Looking at a place from so far away, so many degrees round from the end of the bar and so many up. */
export function cameraFrom(round: number, high: number, target: Point, away: number): Camera {
  const [turn, rise] = [round * (PI / 180), high * (PI / 180)];
  // The end of the bar comes towards the left, where the light is.
  const from: Point = [cos(turn) * cos(rise), sin(rise), -sin(turn) * cos(rise)];
  const eye: Point = [target[0] + from[0] * away, target[1] + from[1] * away, target[2] + from[2] * away];
  const ahead = unit(minus(target, eye));
  const right = unit(cross(ahead, [0, 1, 0]));
  return { eye, right, up: cross(right, ahead), ahead, zoom: 1, middle: { x: 0, y: 0 }, away };
}
/** How far round from the end of the bar one stands, and how high. Narrow, nearer the end, where the plates fill the picture; wide, further round, until the other end comes in. */
export function cameraFor({ width, height }: Stage): Camera {
  const wide = min(1, max(0, (width / height - 1) / 1.1));
  const camera = cameraFrom(34 + 14 * wide, 9 + 3 * wide, [0.09 - 0.12 * wide, -0.012, 0], 2.3);
  // The largest plate, and air round it.
  camera.zoom = min(height / 0.62, width / (0.56 + 0.1 * wide)) * camera.away;
  camera.middle = { x: width * (0.5 - 0.13 * wide), y: height * 0.5 };
  // On a phone the end of the bar stands well in, or whatever's thrown at it is half off the screen when it gets there.
  if (width < 640) camera.middle.x += max(0, min(ROOM, width * 0.24) - project(camera, [SLEEVE, 0, 0]).x);
  return camera;
}

/** Where a place is in the picture, and how many pixels a metre is there. */
export function project(camera: Camera, at: Point): Spot & { scale: number } {
  const to = minus(at, camera.eye);
  const scale = camera.zoom / max(0.05, dot(to, camera.ahead));
  return { x: camera.middle.x + dot(to, camera.right) * scale, y: camera.middle.y - dot(to, camera.up) * scale, scale };
}

/** The place under a finger, on the wall that stands so far in front of the eye. */
export function placeAt(camera: Camera, spot: Spot, away = camera.away): Point {
  const [across, down] = [((spot.x - camera.middle.x) / camera.zoom) * away, ((camera.middle.y - spot.y) / camera.zoom) * away];
  const { eye, right, up, ahead } = camera;
  return [0, 1, 2].map((axis) => eye[axis] + ahead[axis] * away + right[axis] * across + up[axis] * down) as unknown as Point;
}

/** How far along the bar the nearest place to a finger is: for a plate that's being pulled off it. */
export function alongBar(camera: Camera, spot: Spot): number {
  const [from, to] = [project(camera, [0, 0, 0]), project(camera, [0.4, 0, 0])];
  const way = { x: to.x - from.x, y: to.y - from.y };
  const long = hypot(way.x, way.y) || 1;
  const gone = ((spot.x - from.x) * way.x + (spot.y - from.y) * way.y) / long;
  // What's nearer looks longer, so a finger's way isn't the bar's.
  const deep = camera.zoom / from.scale;
  const deeper = camera.ahead[0];
  return (gone * deep) / ((long * (deep + 0.4 * deeper)) / 0.4 - gone * deeper);
}

/** The same camera as the graphics card wants it: a place goes in, and a spot in a canvas this large comes out. */
export function lens(camera: Camera, canvas: Stage): Float32Array {
  const { eye, right, up, ahead, zoom, middle } = camera;
  const [near, far] = [0.3, 9];
  const [sx, sy] = [(2 * zoom) / canvas.width, (2 * zoom) / canvas.height];
  const [ox, oy] = [(2 * middle.x) / canvas.width - 1, 1 - (2 * middle.y) / canvas.height];
  const depth = (far + near) / (far - near);
  const rows = [
    [0, 1, 2].map((axis) => sx * right[axis] + ox * ahead[axis]),
    [0, 1, 2].map((axis) => sy * up[axis] + oy * ahead[axis]),
    [0, 1, 2].map((axis) => depth * ahead[axis]),
    [0, 1, 2].map((axis) => ahead[axis]),
  ].map((row) => [...row, -(row[0] * eye[0] + row[1] * eye[1] + row[2] * eye[2])]);
  rows[2][3] -= (2 * far * near) / (far - near);
  // Columns first, as it's read.
  return new Float32Array([0, 1, 2, 3].flatMap((column) => rows.map((row) => row[column])));
}
