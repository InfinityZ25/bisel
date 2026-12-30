import { act, screen } from "@testing-library/react-native";
import { createRef, Profiler } from "react";
import { makeMutable } from "react-native-reanimated";

import { Gauge, type GaugeHandle, type GaugeProps } from "@bisel/native";

import { draw, pass, styleOf } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const engine = (value?: GaugeProps["value"], more: Partial<GaugeProps> = {}) => <Gauge testID="engine" label="Main engine" max={3000} value={value} {...more} />;
/** Where a hand stands, from 0 to 1 of its scale: a round one goes from -135 to 135 degrees. */
const stands = (id = "engine-hand") => {
  const [{ rotate }] = styleOf(id).transform as [{ rotate: string }];
  return (Number.parseFloat(rotate) + 135) / 270;
};
/** Every place it was in as so much time went by. */
async function watch(ms: number, id?: string) {
  const places: number[] = [];
  for (let gone = 0; gone < ms; gone += 20) {
    await pass(20);
    places.push(stands(id));
  }
  return places;
}

test("it says what it reads and nothing else of it is found: the numbers of its scale are a picture", async () => {
  await draw(engine(1450, { figure: true, format: (value, aloud) => (aloud ? `${value} turns a minute` : `${value / 100}`), children: "× 100 rpm" }));
  expect(screen.getByRole("meter", { name: "Main engine" })).toHaveAccessibilityValue({ min: 0, max: 3000, now: 1450, text: "1450 turns a minute" });
  expect(screen.queryByText("14.5")).toBeNull();
  expect(screen.getByText("14.5", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByText("× 100 rpm")).toBeNull();
});

test("in Spanish a figure is written as it is there, and with nothing to say it rests at its lowest", async () => {
  await draw(<><Gauge label="Caldera" max={4} value={1.5} /><Gauge testID="keel" label="Bajo la quilla" min={2} max={12} /></>, { locale: "es" });
  expect(screen.getByRole("meter", { name: "Caldera" })).toHaveAccessibilityValue({ text: "1,5" });
  expect(screen.getByRole("meter", { name: "Bajo la quilla" })).toHaveAccessibilityValue({ now: 2 });
  expect(stands("keel-hand")).toBeCloseTo(0);
});

test("the needle has mass: it goes past, comes back and rests exactly there", async () => {
  const { rerender } = await draw(engine(0));
  await rerender(engine(1500));
  const places = await watch(1600);
  expect(places[2]).toBeLessThan(0.3);
  // With the same damping as the web the first swing goes about 3% past its target.
  expect(Math.max(...places)).toBeCloseTo(0.515, 2);
  expect(places.at(-1)).toBeCloseTo(0.5, 5);
});

test("with none it never goes past", async () => {
  const { rerender } = await draw(engine(0, { mass: 0 }));
  await rerender(engine(1500, { mass: 0 }));
  const places = await watch(900);
  expect(Math.max(...places)).toBeLessThan(0.5005);
  expect(places.at(-1)).toBeCloseTo(0.5, 5);
});

test("sent somewhere else on its way, it turns round from where it is", async () => {
  const { rerender } = await draw(engine(0));
  await rerender(engine(3000));
  await pass(120);
  const there = stands();
  await rerender(engine(300));
  await pass(1);
  expect(Math.abs(stands() - there)).toBeLessThan(0.02);
  await pass(1600);
  expect(stands()).toBeCloseTo(0.1, 5);
});

test("with more than the scale can show it runs against the pin, says so once, and goes no further", async () => {
  const onPeg = jest.fn();
  const { rerender } = await draw(engine(1450, { onPeg }));
  await rerender(engine(9000, { onPeg }));
  const places = await watch(1800);
  expect(Math.max(...places)).toBeLessThanOrEqual(1.0221);
  expect(places.at(-1)).toBeCloseTo(1.022, 3);
  expect(onPeg.mock.calls).toEqual([["max"]]);
  expect(screen.getByRole("meter")).toHaveAccessibilityValue({ now: 3000 });
});

test("it says which zone it has come into, once, and that it has left them all", async () => {
  const onZoneChange = jest.fn();
  const zones = [{ from: 2100, to: 2500, tone: "warn" }, { from: 2500, tone: "bad" }] as const;
  const { rerender } = await draw(engine(1450, { zones, onZoneChange }));
  for (const value of [2300, 2400, 2800, 900]) {
    await rerender(engine(value, { zones, onZoneChange }));
    await pass(800);
  }
  expect(onZoneChange.mock.calls).toEqual([[zones[0]], [zones[1]], [null]]);
});

test("it leaves a mark at the highest it has been, and lets go of it after a while, or when it's told to", async () => {
  const handle = createRef<GaugeHandle>();
  const { rerender } = await draw(<>{engine(2400, { peak: true, mass: 0, ref: handle })}<Gauge testID="oil" label="Oil" peak={500} mass={0} value={80} /></>);
  await pass(800);
  await rerender(<>{engine(600, { peak: true, mass: 0, ref: handle })}<Gauge testID="oil" label="Oil" peak={500} mass={0} value={20} /></>);
  await pass(400);
  expect(stands("engine-peak")).toBeCloseTo(0.8);
  expect(stands("oil-peak")).toBeCloseTo(0.8);
  await pass(4000);
  expect(stands("engine-peak")).toBeCloseTo(0.8);
  expect(stands("oil-peak")).toBeCloseTo(0.2);
  await act(async () => handle.current!.reset());
  await pass(200);
  expect(stands("engine-peak")).toBeCloseTo(0.2);
});

test("what moves by itself moves the needle, and nothing is drawn again but what's read aloud, once a second", async () => {
  const level = makeMutable(0);
  const drawn = jest.fn();
  await draw(<Profiler id="vu" onRender={drawn}>{engine(level, { mass: 0 })}</Profiler>);
  await pass(500);
  drawn.mockClear();
  for (let step = 1; step <= 80; step++) {
    level.value = step * 30;
    await pass(20);
  }
  expect(stands()).toBeGreaterThan(0.6);
  expect(drawn.mock.calls.length).toBeLessThanOrEqual(2);
  await pass(1200);
  expect(stands()).toBeCloseTo(0.8, 4);
  expect(screen.getByRole("meter")).toHaveAccessibilityValue({ now: 2400 });
});

test("told by hand it goes there too, and its figure keeps up", async () => {
  const handle = createRef<GaugeHandle>();
  await draw(engine(undefined, { ref: handle, figure: true }));
  await act(async () => handle.current!.set(1200));
  await pass(1600);
  expect(stands()).toBeCloseTo(0.4, 4);
  expect(screen.getByText("1,200", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByRole("meter")).toHaveAccessibilityValue({ now: 1200, text: "1,200" });
});

test("woken, it runs to the end and back before it says anything", async () => {
  const onPeg = jest.fn();
  await draw(engine(900, { wake: true, onPeg }));
  const places = await watch(2400);
  expect(Math.max(...places)).toBeGreaterThan(0.8);
  expect(places.at(-1)).toBeCloseTo(0.3, 5);
  expect(onPeg).not.toHaveBeenCalled();
});

test("for whoever asked for less motion it's there at once, and doesn't shiver or wake", async () => {
  const { rerender } = await draw(engine(600, { wake: true, tremble: 1 }), { prefers: { reducedMotion: true } });
  expect(Math.max(...(await watch(300)))).toBeCloseTo(0.2, 5);
  await rerender(engine(2700, { wake: true, tremble: 1 }));
  await pass(20);
  expect(stands()).toBeCloseTo(0.9, 5);
});

test("a band of light in pieces lights whole ones, and one that's whole has an end that's lit", async () => {
  await draw(<><Gauge testID="wheelhouse" look="segments" label="Wheelhouse" value={64} peak /><Gauge testID="main" look="arc" label="Fire main" value={64} /></>);
  await pass(300);
  expect(stands("main-lead")).toBeCloseTo(0.64, 5);
  // Two halves of a ring make it, and each is let out by a window of its own.
  expect(screen.getByTestId("wheelhouse-light", { includeHiddenElements: true }).children).toHaveLength(2);
  expect(screen.queryByTestId("wheelhouse-lead", { includeHiddenElements: true })).toBeNull();
});
