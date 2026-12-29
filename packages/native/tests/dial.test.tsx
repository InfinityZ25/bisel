import { act, fireEvent, screen } from "@testing-library/react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Button, Dial, Field, type DialProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** The middle of a knob 112 across, and where that is on the screen. */
const [HALF, SCREEN] = [56, 300];
type Way = readonly [x: number, y: number][];
/** Takes the knob in its middle, unless it's said where, and goes through these places, counted from there. */
async function turn(id: string, way: Way, { from = [0, 0] as readonly [number, number], letGo = true } = {}) {
  const hand = createGestureController(id);
  const at = ([x, y]: readonly [number, number]) => ({ x: HALF + from[0] + x, y: HALF + from[1] + y, absoluteX: SCREEN + from[0] + x, absoluteY: SCREEN + from[1] + y });
  await act(async () => {
    hand.begin(at([0, 0]));
    if (way.length) hand.activate(at([0, 0]));
    for (const place of way) hand.update(at(place));
    if (letGo) way.length ? hand.end(at(way.at(-1)!)) : hand.fail(at([0, 0]));
  });
  await pass(50);
  if (letGo) await pass(600);
  return hand;
}
const up = (far: number, steps = 6): Way => Array.from({ length: steps }, (_, index) => [0, (-far * (index + 1)) / steps] as [number, number]);
/** Round the middle, from the top and clockwise, this far out. */
const round = (degrees: number, out: number, start = 0): Way => Array.from({ length: 12 }, (_, index) => ((start + (degrees * (index + 1)) / 12) * Math.PI) / 180).map((angle) => [out * Math.sin(angle), -out * Math.cos(angle)] as [number, number]);

const Knob = (props: DialProps) => <Dial testID="horn" aria-label="Foghorn" size={112} {...props} />;

test("a hand going up turns it, two hundred points from one end to the other, and it's saved once", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<Knob defaultValue={40} onValueChange={change} onValueCommit={commit} />);
  await turn("horn", up(50));
  expect(change.mock.calls.at(-1)).toEqual([65]);
  expect(change.mock.calls.length).toBeGreaterThan(3);
  expect(commit.mock.calls).toEqual([[65]]);
  expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 65, min: 0, max: 100 });
});

test("across works as well, and to the right is more", async () => {
  const change = jest.fn();
  await draw(<Knob defaultValue={40} onValueChange={change} />);
  await turn("horn", [[10, 0], [20, 1], [40, 2]]);
  expect(change.mock.calls.at(-1)).toEqual([60]);
});

test("a finger that goes round it turns it by as much as it goes round", async () => {
  const change = jest.fn();
  await draw(<Knob defaultValue={20} onValueChange={change} />);
  // By its rim, it's round from the start: 81 degrees are three tenths of the way.
  await turn("horn", round(81, 50).map(([x, y]) => [x, y + 50]), { from: [0, -50] });
  expect(change.mock.calls.at(-1)).toEqual([50]);
});

test("away to one side it's finer", async () => {
  const change = jest.fn();
  await draw(<Knob defaultValue={40} onValueChange={change} />);
  await turn("horn", [[0, -30], [0, -61], [150, -61], [150, -141]]);
  // The first 61 points are 31 of them, and the other eighty are an eighth of forty.
  expect(change.mock.calls.at(-1)).toEqual([76]);
});

test("past an end it stays at the end, and from there it comes back at once", async () => {
  const change = jest.fn();
  await draw(<Knob defaultValue={90} onValueChange={change} />);
  await turn("horn", [...up(400), [0, -390]]);
  expect(change.mock.calls.at(-1)).toEqual([100]);
  expect(change.mock.calls.every(([value]) => value <= 100)).toBe(true);
});

test("twice in one place takes it back, and once doesn't", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<Knob defaultValue={64} onValueChange={change} onValueCommit={commit} />);
  await turn("horn", up(-60));
  expect(change.mock.calls.at(-1)).toEqual([34]);
  const before = change.mock.calls.length;
  await turn("horn", []);
  expect(change).toHaveBeenCalledTimes(before);
  // Too long after the first.
  await turn("horn", []);
  expect(change).toHaveBeenCalledTimes(before);
  const hand = createGestureController("horn");
  const middle = { x: HALF, y: HALF, absoluteX: SCREEN, absoluteY: SCREEN };
  await act(async () => {
    for (let time = 0; time < 2; time++) {
      hand.begin(middle);
      hand.fail(middle);
    }
  });
  await pass(100);
  expect(change.mock.calls.at(-1)).toEqual([64]);
  expect(commit.mock.calls).toEqual([[34], [64]]);
});

test("the hand is told at each of its few steps, and at the ends", async () => {
  const haptics = jest.fn();
  await draw(<Dial testID="horn" aria-label="Wipers" size={112} max={4} step={1} defaultValue={1} />, { haptics });
  const hand = createGestureController("horn");
  const at = (y: number) => ({ x: HALF, y: HALF - y, absoluteX: SCREEN, absoluteY: SCREEN - y });
  await act(async () => hand.begin(at(0)));
  await act(async () => hand.activate(at(0)));
  for (const y of [25, 50, 75, 100, 125, 150]) {
    await act(async () => hand.update(at(y)));
    await pass(40);
  }
  await act(async () => hand.end(at(150)));
  expect(haptics.mock.calls).toEqual([["tick"], ["tick"], ["tap"]]);
});

test("a ring is pulled by its thumb, and a press on it brings the thumb there", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  const ring = 240;
  await draw(<Dial look="ring" testID="heat" aria-label="Heating" min={10} max={30} step={0.5} defaultValue={20} onValueChange={change} onValueCommit={commit} />);
  // At 20 its thumb is at the top. The radius is what's left of a half: 120, half a thumb of 25.2, and one.
  const radius = ring / 2 - 25.2 / 2 - 1;
  const hand = createGestureController("heat");
  const at = (degrees: number) => ({ absoluteX: SCREEN + radius * Math.sin((degrees * Math.PI) / 180), absoluteY: SCREEN - radius * Math.cos((degrees * Math.PI) / 180) });
  await act(async () => {
    hand.begin({ x: 22, y: 22, ...at(0) });
    hand.activate(at(0));
    for (let degrees = 9; degrees <= 54; degrees += 9) hand.update(at(degrees));
    hand.end(at(54));
  });
  await pass(600);
  expect(change.mock.calls.at(-1)).toEqual([24]);
  const tap = createGestureController("heat-tap");
  const press = async (x: number, y: number) => {
    await act(async () => {
      tap.begin({ x, y });
      tap.activate({ x, y });
      tap.end({ x, y });
    });
    await pass(600);
  };
  await press(120 - radius, 120);
  expect(change.mock.calls.at(-1)).toEqual([13.5]);
  // The middle is whoever's put something there.
  await press(120, 100);
  expect(commit.mock.calls).toEqual([[24], [13.5]]);
});

test("what's in the middle of a ring can still be found and pressed", async () => {
  const press = jest.fn();
  await draw(<Dial look="ring" aria-label="Heating"><Button onPress={press}>Warmer</Button></Dial>);
  expect(screen.getByRole("adjustable", { name: "Heating" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Warmer" }));
  expect(press).toHaveBeenCalled();
});

test("kept by an app that refuses, it goes back to what the app says", async () => {
  const change = jest.fn();
  await draw(<Dial look="ring" testID="heat" aria-label="Heating" value={50} onValueChange={change} />);
  const thumb = screen.getByTestId("heat-thumb", { includeHiddenElements: true });
  const hand = createGestureController("heat");
  await act(async () => {
    hand.begin({ x: 22, y: 22, absoluteX: SCREEN, absoluteY: SCREEN - 106.4 });
    hand.activate({ absoluteX: SCREEN, absoluteY: SCREEN - 106.4 });
    hand.update({ absoluteX: SCREEN + 106.4, absoluteY: SCREEN });
  });
  await pass(50);
  expect(thumb).not.toHaveAnimatedStyle({ transform: [{ translateX: 0 }, { translateY: -106.4 }] });
  await act(async () => hand.end({ absoluteX: SCREEN + 106.4, absoluteY: SCREEN }));
  await pass(50);
  await pass(1200);
  expect(change).toHaveBeenCalled();
  expect(thumb).toHaveAnimatedStyle({ transform: [{ translateX: 0 }, { translateY: -106.4 }] });
});

test("a screen reader turns it a tenth at a time or a step at a time, puts it back, and hears it with its unit", async () => {
  const commit = jest.fn();
  await draw(<Knob defaultValue={64} format={(value) => `${value} %`} onValueCommit={commit} />);
  const dial = screen.getByRole("adjustable", { name: "Foghorn" });
  expect(dial).toHaveAccessibilityValue({ text: "64 %" });
  const names = Object.fromEntries((dial.props.accessibilityActions as { name: string; label?: string }[]).map(({ name, label }) => [label ?? name, name]));
  for (const label of ["increment", "Increase", "decrement", "Decrease", "Put it back as it was"]) await fireEvent(dial, "accessibilityAction", { nativeEvent: { actionName: names[label] } });
  expect(commit.mock.calls).toEqual([[74], [75], [65], [64]]);
});

test("with few steps a swipe is one of them", async () => {
  const commit = jest.fn();
  await draw(<Dial aria-label="Wipers" max={6} defaultValue={2} onValueCommit={commit} />);
  await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  expect(commit.mock.calls).toEqual([[3]]);
});

test("in a field that's off, it's off, and takes its name from it", async () => {
  const change = jest.fn();
  await draw(<Field label="Searchlight" hint="Off by day" disabled><Dial testID="horn" size={112} onValueChange={change} /></Field>);
  const dial = screen.getByRole("adjustable", { name: "Searchlight" });
  expect(dial).toBeDisabled();
  expect(dial.props.accessibilityHint).toBe("Off by day");
  await turn("horn", up(50));
  await fireEvent(dial, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  expect(change).not.toHaveBeenCalled();
});

test("taken in mid-turn by the system, it stays where the hand had it", async () => {
  const commit = jest.fn();
  await draw(<Knob defaultValue={40} onValueCommit={commit} />);
  const hand = await turn("horn", up(50), { letGo: false });
  await act(async () => hand.cancel());
  await pass(600);
  expect(commit.mock.calls).toEqual([[65]]);
});
