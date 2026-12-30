import { act, screen } from "@testing-library/react-native";
import { createRef } from "react";
import { Path } from "react-native-svg";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Text, Vessel, type VesselHandle, type VesselProps } from "@bisel/native";

import { draw, pass, styleOf } from "./setup/screen";

// Jest has no viewport for Reanimated to measure. Keep this vessel on screen.
jest.mock("react-native-reanimated", () => ({ __esModule: true, ...jest.requireActual("react-native-reanimated"), measure: () => ({ pageY: 0, height: 210 }) }));

// SVG drops Reanimated's test metadata when passing a path to the host view.
const paths = jest.spyOn(Path.prototype, "render");
beforeEach(() => {
  paths.mockClear();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

const hidden = { includeHiddenElements: true } as const;
const drop = "M72 2C84 30 122 58 122 94A50 50 0 0 1 22 94C22 58 60 30 72 2Z";
const tank = (value: number, more: Partial<VesselProps> = {}) => <Vessel testID="tank" label="Diesel in the day tank" value={value} style={{ width: 210 }} {...more} />;
/** The line along its surface, as heights from the left to the right. */
function surface(id = "tank-edge") {
  const path = paths.mock.contexts.findLast((item: Path) => item.props.testID === id);
  const { d } = (path!.props as { jestAnimatedProps: { value: { d: string } } }).jestAnimatedProps.value;
  return [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[QL]|$)/g)].map(([, , y]) => Number(y));
}
/** How far one side stands from the other, and more than nothing when the left is the higher. */
const slope = () => {
  const line = surface();
  return line.at(-1)! - line[0]!;
};
/** How high its level is, in points from the bottom of the glass: the strip its surface is on begins 58 above it. */
const deep = () => 200 - (styleOf("tank-surface").transform as [{ translateY: number }])[0].translateY - 58;

test("it says how far it is, and the words over it are found once although they're drawn twice", async () => {
  await draw(<>{tank(72, { children: <Text>Day tank</Text> })}<Vessel label="Saved" shape={drop} value={1} max={4}><Text>Water</Text></Vessel></>, { locale: "es" });
  const vessel = screen.getByRole("progressbar", { name: "Diesel in the day tank" });
  expect(vessel).toHaveAccessibilityValue({ min: 0, max: 100, now: 72 });
  expect((vessel.props["aria-valuetext"] as string).replace(/\s/, " ")).toBe("72 %");
  expect(screen.getByRole("progressbar", { name: "Saved" })).toHaveAccessibilityValue({ now: 25 });
  for (const words of ["Day tank", "Water"]) {
    expect(screen.queryByText(words)).toBeNull();
    expect(screen.getAllByText(words, hidden)).toHaveLength(2);
  }
});

test("what's poured in rises past nothing and comes to rest exactly there", async () => {
  const { rerender } = await draw(tank(20));
  expect(deep()).toBeCloseTo(40);
  await rerender(tank(80));
  await pass(250);
  expect(deep()).toBeGreaterThan(60);
  expect(deep()).toBeLessThan(150);
  await pass(8000);
  expect(deep()).toBeCloseTo(160);
  expect(slope()).toBeCloseTo(0);
  // At rest it's worked out no more.
  const [before, frames] = [surface(), jest.spyOn(globalThis, "requestAnimationFrame")];
  await pass(500);
  expect(frames).not.toHaveBeenCalled();
  expect(surface()).toEqual(before);
  frames.mockRestore();
});

test("pressed on one side it slops to the other, and comes to rest", async () => {
  await draw(tank(50));
  const hand = createGestureController("tank");
  await act(async () => hand.begin({ x: 30, y: 120 }));
  await pass(120);
  // The first wave crests on the side that was hit, as on the web.
  expect(slope()).toBeGreaterThan(8);
  await act(async () => hand.fail({ x: 30, y: 120 }));
  await pass(8000);
  expect(slope()).toBeCloseTo(0);
  expect(deep()).toBeCloseTo(100);
});

test("the app can knock it from either side", async () => {
  const handle = createRef<VesselHandle>();
  await draw(tank(50, { ref: handle }));
  await act(async () => handle.current!.knock(1, 1));
  await pass(120);
  const right = slope();
  await pass(8000);
  await act(async () => handle.current!.knock(-1, 1));
  await pass(120);
  expect(Math.sign(slope())).toBe(-Math.sign(right));
});

test("with less motion it's there at once, and nothing slops", async () => {
  const { rerender } = await draw(tank(20), { prefers: { reducedMotion: true } });
  await rerender(tank(80));
  await pass(1);
  expect(deep()).toBeCloseTo(160);
  await act(async () => createGestureController("tank").begin({ x: 30, y: 120 }));
  await pass(200);
  expect(slope()).toBeCloseTo(0);
});

test("empty and full, and past both", async () => {
  const { rerender } = await draw(tank(-20));
  expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ now: 0 });
  expect(deep()).toBeLessThan(0);
  await rerender(tank(400));
  await pass(8000);
  expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ now: 100 });
  expect(deep()).toBeGreaterThan(200);
  await rerender(tank(5, { max: 0 }));
  expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ now: 0 });
});

describe("on a phone that knows which way is down", () => {
  let turn: (x: number, y: number) => void = () => {};
  let listening = 0;
  beforeEach(() => {
    Object.assign(globalThis, {
      GravitySensor: class {
        x = 0; y = 0; z = 0;
        addEventListener(_: string, heard: () => void) {
          turn = (x, y) => {
            Object.assign(this, { x: x * 9.81, y: y * 9.81 });
            heard();
          };
        }
        start() { listening += 1; }
        stop() { listening -= 1; }
      },
    });
  });
  afterEach(() => void delete (globalThis as { GravitySensor?: unknown }).GravitySensor);
  const lean = (degrees: number) => act(async () => turn(Math.sin((degrees * Math.PI) / 180), -Math.cos((degrees * Math.PI) / 180)));

  test("what's in it stays level in the room, as steep as the phone is turned", async () => {
    const { unmount } = await draw(tank(50));
    await lean(0);
    await pass(100);
    await lean(10);
    await pass(8000);
    // The right edge is lower, so there it stands higher in the glass: ten degrees across two hundred points.
    expect(slope()).toBeLessThan(-26);
    expect(slope()).toBeGreaterThan(-44);
    await lean(0);
    await pass(8000);
    expect(slope()).toBeCloseTo(0);
    expect(listening).toBe(1);
    await unmount();
    expect(listening).toBe(0);
  });

  test("nobody asks the phone for it when it's told not to tilt, or with less motion", async () => {
    await draw(tank(50, { tilts: false }));
    await draw(tank(50), { prefers: { reducedMotion: true } });
    expect(listening).toBe(0);
  });
});
