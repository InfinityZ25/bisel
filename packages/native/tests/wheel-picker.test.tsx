import { act, fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Field, WheelPicker, WheelPickerGroup, type WheelPickerProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

const ROW = 36;
const knots = ["Bowline", "Clove", "Eight", "Reef", "Rolling", "Bend"];
const minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0"));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** Moves the drum by this many rows, and lets go of it at this speed, in rows a second. */
async function drag(id: string, rows: number, speed = 0, { canceled = false, steps = 4, lets = true } = {}) {
  const hand = createGestureController(id);
  await act(async () => {
    hand.begin({ y: 78 });
    hand.activate({ translationY: 0 });
  });
  for (let step = 1; step <= steps; step++) {
    await act(async () => hand.update({ translationY: (-rows * ROW * step) / steps }));
    await pass(17);
  }
  await act(async () => {
    if (!lets) return;
    if (canceled) hand.cancel({ translationY: -rows * ROW, velocityY: -speed * ROW });
    else hand.end({ translationY: -rows * ROW, velocityY: -speed * ROW });
  });
  return hand;
}
/** A finger down and up again, this far from the middle in rows. */
async function press(id: string, rows: number) {
  const [pan, tap] = [createGestureController(id), createGestureController(`${id}-tap`)];
  await act(async () => {
    pan.begin({ y: 78 + rows * ROW });
    tap.begin({ y: 78 + rows * ROW });
    pan.fail();
    tap.activate({ y: 78 + rows * ROW });
    tap.end({ y: 78 + rows * ROW });
  });
}
const wheel = (name?: string) => screen.getByRole("adjustable", name ? { name } : undefined);
function Kept({ start = "Eight", ...props }: Partial<WheelPickerProps> & { start?: string }) {
  const [value, setValue] = useState(start);
  return <WheelPicker testID="wheel" label="Knot" options={knots} {...props} value={value} onValueChange={(next) => { setValue(next); props.onValueChange?.(next); }} />;
}

test("dragged, it tells of every row that goes by, and saves once it's at rest", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<Kept onValueChange={change} onValueCommit={commit} />);
  await drag("wheel", 2.2);
  await pass(20);
  expect(change.mock.calls).toEqual([["Reef"], ["Rolling"]]);
  expect(commit).not.toHaveBeenCalled();
  await pass(900);
  expect(commit.mock.calls).toEqual([["Rolling"]]);
  expect(wheel()).toHaveAccessibilityValue({ text: "Rolling", now: 4, min: 0, max: 5 });
});

test("thrown, it goes on, and stops on a row", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<WheelPicker testID="wheel" label="Minutes" options={minutes} loop defaultValue="58" onValueChange={change} onValueCommit={commit} />);
  await drag("wheel", 1, 20);
  await pass(4000);
  // One by hand, and as many again as a drum at that speed goes: round the end, and in order.
  expect(change.mock.calls.slice(0, 4).flat()).toEqual(["59", "00", "01", "02"]);
  expect(commit.mock.calls).toEqual([["03"]]);
});

test("held still before it's let go, it isn't thrown", async () => {
  const commit = jest.fn();
  await draw(<Kept onValueCommit={commit} />);
  const hand = await drag("wheel", 1, 0, { lets: false });
  await pass(300);
  await act(async () => hand.end({ translationY: -ROW, velocityY: -40 * ROW }));
  await pass(900);
  expect(commit.mock.calls).toEqual([["Reef"]]);
});

test("caught in the middle of a throw it stops there, and a throw past the end stops at the end", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<WheelPicker testID="wheel" label="Minutes" options={minutes} defaultValue="00" onValueChange={change} onValueCommit={commit} />);
  await drag("wheel", 1, 40);
  await pass(120);
  await press("wheel", 1);
  await pass(1000);
  const [stopped] = commit.mock.calls[0]!;
  expect(Number(stopped)).toBeGreaterThan(1);
  expect(Number(stopped)).toBeLessThan(8);
  await drag("wheel", -1, -90);
  await pass(4000);
  expect(commit.mock.calls.at(-1)).toEqual(["00"]);
});

test("a press on a row brings that one to the middle", async () => {
  const commit = jest.fn();
  await draw(<Kept onValueCommit={commit} />);
  await press("wheel", 1);
  await pass(700);
  expect(commit.mock.calls).toEqual([["Reef"]]);
  await press("wheel", -1.75);
  await pass(700);
  expect(commit.mock.calls.at(-1)).toEqual(["Clove"]);
});

test("turned by the app it goes there and tells nobody, and an app that says no has it back", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  const { rerender } = await draw(<WheelPicker testID="wheel" label="Knot" options={knots} value="Eight" onValueChange={change} onValueCommit={commit} />);
  await rerender(<WheelPicker testID="wheel" label="Knot" options={knots} value="Bend" onValueChange={change} onValueCommit={commit} />);
  await pass(1000);
  expect(change).not.toHaveBeenCalled();
  // From where it was turned to.
  await drag("wheel", -1);
  await pass(700);
  expect(change.mock.calls).toEqual([["Rolling"]]);
  expect(commit.mock.calls).toEqual([["Rolling"]]);
  await pass(1000);
  // It went back to Bend, so one down from there is Rolling again.
  await drag("wheel", -1);
  await pass(20);
  expect(change.mock.calls).toEqual([["Rolling"], ["Rolling"]]);
});

test("the hand feels each row, and the end otherwise", async () => {
  const haptics = jest.fn();
  let time = 1000;
  const now = jest.spyOn(Date, "now").mockImplementation(() => (time += 50));
  await draw(<Kept start="Reef" />, { haptics });
  await drag("wheel", 2, 0, { steps: 8 });
  await pass(60);
  expect(haptics.mock.calls).toEqual([["tick"], ["tap"]]);
  now.mockRestore();
});

test("a screen reader hears it with its unit, and turns it a row at a time", async () => {
  const commit = jest.fn();
  await draw(
    <WheelPickerGroup label="Leaves at">
      <WheelPicker label="Hour" options={["06", "07", "08"]} unit="h" defaultValue="07" onValueCommit={commit} />
      <WheelPicker label="Minutes" options={["00", "30"]} unit="min" />
    </WheelPickerGroup>,
  );
  // An iPhone doesn't say what a group is called, so each says it.
  const hour = wheel("Leaves at, Hour");
  expect(hour).toHaveAccessibilityValue({ text: "07 h", now: 1, min: 0, max: 2 });
  await fireEvent(hour, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  expect(hour).toHaveAccessibilityValue({ text: "08 h", now: 2, min: 0, max: 2 });
  await fireEvent(hour, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  await fireEvent(hour, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
  expect(commit.mock.calls).toEqual([["08"], ["07"]]);
  expect(wheel("Leaves at, Minutes")).toHaveAccessibilityValue({ text: "00 min", now: 0, min: 0, max: 1 });
});

test("in a field it takes its name and its hint, and it's off when that is", async () => {
  const change = jest.fn();
  await draw(<Field label="Boats" hint="On the slip" disabled><WheelPicker testID="wheel" options={["1", "2", "3"]} onValueChange={change} /></Field>);
  expect(wheel("Boats").props.accessibilityHint).toBe("On the slip");
  expect(wheel()).toBeDisabled();
  await drag("wheel", 1);
  await fireEvent(wheel(), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  await pass(500);
  expect(change).not.toHaveBeenCalled();
});

test("with less motion it's there at once", async () => {
  const commit = jest.fn();
  await draw(<Kept onValueCommit={commit} />, { prefers: { reducedMotion: true } });
  await press("wheel", 1);
  await pass(40);
  expect(commit.mock.calls).toEqual([["Reef"]]);
});

test("with nothing in it, it's still there", async () => {
  await draw(<WheelPicker label="Knot" options={[]} />);
  expect(wheel("Knot").props["aria-valuetext"] ?? "").toBe("");
});
