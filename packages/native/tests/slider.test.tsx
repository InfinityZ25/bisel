import { act, fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Field, Slider } from "@bisel/native";

import { draw, pass, styleOf } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** As wide as makes the thumb's way 300 points. */
const lay = () => fireEvent(screen.getByRole("adjustable"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 44 } } });
/** Where the finger is, for a share of the way. */
const at = (share: number) => 10 + share * 300;
async function drag(from: number, to: number, { steps = 6 } = {}) {
  const hand = createGestureController("speed");
  await act(async () => {
    hand.begin({ x: at(from) });
    hand.activate({ x: at(from), translationX: 0 });
    for (let step = 1; step <= steps; step++) hand.update({ x: at(from + ((to - from) * step) / steps), translationX: ((to - from) * step * 300) / steps });
    hand.end({ x: at(to) });
  });
  await pass(600);
}

test("a hand on the thumb moves it as it moves, and it's saved once", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<Slider testID="speed" aria-label="Speed" max={30} defaultValue={15} onValueChange={change} onValueCommit={commit} />);
  await lay();
  await drag(0.5, 0.8);
  expect(change.mock.calls.at(-1)).toEqual([24]);
  expect(change.mock.calls.length).toBeGreaterThan(2);
  expect(commit.mock.calls).toEqual([[24]]);
  expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 24, min: 0, max: 30 });
});

test("taken a little to one side, it keeps that distance", async () => {
  const change = jest.fn();
  await draw(<Slider testID="speed" aria-label="Speed" defaultValue={50} onValueChange={change} />);
  await lay();
  // Ten points off its middle, and moved ten: ten, and not twenty.
  await drag(0.5 + 10 / 300, 0.5 + 40 / 300);
  expect(change.mock.calls.at(-1)).toEqual([60]);
});

test("a press anywhere brings the thumb to the finger", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<Slider testID="speed" aria-label="Speed" onValueChange={change} onValueCommit={commit} />);
  await lay();
  const tap = createGestureController("speed-tap");
  await act(async () => {
    tap.begin({ x: at(0.75) });
    tap.activate({ x: at(0.75) });
    tap.end({ x: at(0.75) });
  });
  await pass(50);
  expect(change.mock.calls).toEqual([[75]]);
  expect(commit.mock.calls).toEqual([[75]]);
});

test("past an end it stays at the end", async () => {
  const change = jest.fn();
  await draw(<Slider testID="speed" aria-label="Speed" defaultValue={10} onValueChange={change} />);
  await lay();
  await drag(0.1, -0.3);
  expect(change.mock.calls.at(-1)).toEqual([0]);
});

test("from right to left it fills the other way", async () => {
  const change = jest.fn();
  await draw(<Slider testID="speed" aria-label="Speed" defaultValue={0} onValueChange={change} />, { direction: "rtl" });
  await lay();
  await drag(1, 0.75);
  expect(change.mock.calls.at(-1)).toEqual([25]);
});

test("the hand is told at each mark and at the ends", async () => {
  const haptics = jest.fn();
  const now = jest.spyOn(Date, "now");
  let time = 1000;
  now.mockImplementation(() => (time += 50));
  await draw(<Slider testID="speed" aria-label="Tide" max={100} defaultValue={40} marks={[50]} />, { haptics });
  await lay();
  await drag(0.4, 0.6, { steps: 20 });
  expect(haptics.mock.calls).toEqual([["tick"]]);
  await drag(0.6, 1, { steps: 10 });
  expect(haptics.mock.calls).toEqual([["tick"], ["tap"]]);
  now.mockRestore();
});

test("a screen reader moves it a tenth at a time, and hears it with its unit", async () => {
  const commit = jest.fn();
  await draw(<Field label="Speed" hint="In knots"><Slider max={30} defaultValue={12} format={(value) => `${value} knots`} onValueCommit={commit} /></Field>);
  const slider = screen.getByRole("adjustable", { name: "Speed" });
  expect(slider).toHaveAccessibilityValue({ text: "12 knots" });
  expect(slider.props.accessibilityHint).toBe("In knots");
  await fireEvent(slider, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  await fireEvent(slider, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  await fireEvent(slider, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
  expect(commit.mock.calls).toEqual([[15], [18], [15]]);
});

test("in a field that's off, it's off", async () => {
  const change = jest.fn();
  await draw(<Field label="Ballast" disabled><Slider testID="speed" onValueChange={change} /></Field>);
  await lay();
  await drag(0, 0.5);
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole("adjustable")).toBeDisabled();
});

test("an app that keeps it to less gets the thumb back to that", async () => {
  function Kept() {
    const [speed, setSpeed] = useState(10);
    return <Slider testID="speed" aria-label="Speed" value={speed} onValueChange={(next) => setSpeed(Math.min(next, 40))} />;
  }
  await draw(<Kept />);
  await lay();
  await drag(0.1, 0.9);
  await pass(800);
  expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 40 });
  expect((styleOf("speed-thumb") as { transform: [{ translateX: number }] }).transform[0].translateX).toBeCloseTo(120);
});
