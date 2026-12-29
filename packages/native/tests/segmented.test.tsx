import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Field, Segmented, type SegmentedProps } from "@bisel/native";

import { draw, pass, styleOf } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

const options = [{ value: "day", label: "Day" }, { value: "tide", label: "Tide" }, { value: "season", label: "Season" }];
const Period = (props: Partial<SegmentedProps>) => <Segmented full testID="period" label="Period" options={options} defaultValue="tide" {...props} />;
/** Three of a hundred points each, in the order they're read, from whichever side that is. */
async function lay({ from = "left" } = {}) {
  const places = from === "left" ? [2, 102, 202] : [202, 102, 2];
  for (const [index, radio] of screen.getAllByRole("radio").entries()) await fireEvent(radio.parent!.parent!, "layout", { nativeEvent: { layout: { x: places[index], y: 2, width: 100, height: 40 } } });
  await pass(50);
}
/** Takes the one that's chosen this far, and lets go of it at this speed. */
async function slide(from: string, translationX: number, velocityX = 0, { canceled = false, steps = 6 } = {}) {
  const finger = createGestureController(`period-${from}`);
  await act(async () => {
    finger.begin();
    finger.activate({ translationX: 0 });
    for (let step = 1; step <= steps; step++) finger.update({ translationX: (translationX * step) / steps });
    if (canceled) finger.cancel({ translationX, velocityX });
    else finger.end({ translationX, velocityX });
  });
  await pass(700);
}
const thumbAt = (x: number, width = 100) => expect(styleOf("period-thumb")).toMatchObject({ width, height: 40, transform: [{ translateX: x }, { translateY: 2 }, { scale: 1 }] });
const chosen = () => screen.getAllByRole("radio").filter((radio) => radio.props["aria-checked"] ?? radio.props.accessibilityState?.checked).map((radio) => radio.props["aria-label"] ?? radio.props.accessibilityLabel);

test("a press chooses, the selection goes there and the hand is told", async () => {
  const [change, haptics] = [jest.fn(), jest.fn()];
  await draw(<Period onValueChange={change} />, { haptics });
  await lay();
  thumbAt(102);
  await hand().press(screen.getByRole("radio", { name: "Season" }));
  await pass(700);
  expect(change.mock.calls).toEqual([["season"]]);
  expect(chosen()).toEqual(["Season"]);
  thumbAt(202);
  // The one that's chosen has nothing left to do.
  await hand().press(screen.getByRole("radio", { name: "Season" }));
  expect(change).toHaveBeenCalledTimes(1);
  expect(haptics.mock.calls).toEqual([["tick"]]);
});

test("the selection can be taken along, and it's felt at each it goes over", async () => {
  const [change, haptics] = [jest.fn(), jest.fn()];
  // A motor rests between two ticks, and a test has no time for that.
  let time = Date.now() + 1000;
  const now = jest.spyOn(Date, "now");
  now.mockImplementation(() => (time += 30));
  await draw(<Period defaultValue="day" onValueChange={change} />, { haptics });
  await lay();
  await slide("day", 190);
  // Two went by, and only the last is chosen.
  expect(haptics.mock.calls).toEqual([["tick"], ["tick"]]);
  expect(change.mock.calls).toEqual([["season"]]);
  thumbAt(202);
  now.mockRestore();
});

test("a little way isn't enough, and a throw is", async () => {
  const change = jest.fn();
  await draw(<Period onValueChange={change} />);
  await lay();
  await slide("tide", 40);
  expect(change).not.toHaveBeenCalled();
  thumbAt(102);
  await slide("tide", -20, -900);
  expect(change.mock.calls).toEqual([["day"]]);
  thumbAt(2);
});

test("past the last one it's pressed against the end, and stays inside", async () => {
  await draw(<Period defaultValue="season" />);
  await lay();
  const finger = createGestureController("period-season");
  await act(async () => {
    finger.begin();
    finger.activate({ translationX: 0 });
    finger.update({ translationX: 400 });
  });
  await pass(200);
  const { width, transform } = styleOf("period-thumb") as { width: number; transform: [{ translateX: number }] };
  expect(width).toBeLessThan(90);
  expect(transform[0].translateX + width).toBeCloseTo(302);
  await act(async () => finger.end({ translationX: 400 }));
  await pass(700);
  thumbAt(202);
});

test("an app that says no gets the selection back where it was", async () => {
  const change = jest.fn();
  await draw(<Period value="tide" onValueChange={change} />);
  await lay();
  await slide("tide", 100);
  await pass(700);
  expect(change.mock.calls).toEqual([["season"]]);
  expect(chosen()).toEqual(["Tide"]);
  thumbAt(102);
});

test("one that's off can't be chosen, nor slid to", async () => {
  const change = jest.fn();
  await draw(<Period options={options.map((option) => ({ ...option, disabled: option.value === "season" }))} onValueChange={change} />);
  await lay();
  await hand().press(screen.getByRole("radio", { name: "Season" }));
  await slide("tide", 100);
  expect(change).not.toHaveBeenCalled();
  thumbAt(102);
});

test("taken away by something else, it changes nothing", async () => {
  const change = jest.fn();
  await draw(<Period onValueChange={change} />);
  await lay();
  await slide("tide", 100, 2000, { canceled: true });
  expect(change).not.toHaveBeenCalled();
  thumbAt(102);
});

test("from right to left the first is on the right, and a hand finds it there", async () => {
  const change = jest.fn();
  await draw(<Period onValueChange={change} />, { direction: "rtl" });
  await lay({ from: "right" });
  await slide("tide", 100);
  expect(change.mock.calls).toEqual([["day"]]);
});

test("it's named by itself or by its field, and so is each of them", async () => {
  await draw(<Field label="Period" hint="Tides are from the harbour's own table"><Segmented full testID="period" options={[...options, { value: "ever", label: "Ever", name: "For ever" }]} /></Field>);
  const group = screen.getByTestId("period");
  expect(group.props).toMatchObject({ role: "radiogroup", "aria-label": "Period" });
  expect(group.props.accessibilityHint).toBe("Tides are from the harbour's own table");
  expect(screen.getAllByRole("radio")).toHaveLength(4);
  // A phone goes straight to the segments, so each says what it's one of.
  expect(screen.getByRole("radio", { name: "For ever" }).props.accessibilityHint).toBe("Period");
  expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
});

test("in a field that's off, it's off", async () => {
  const change = jest.fn();
  await draw(<Field label="Period" disabled><Period onValueChange={change} /></Field>);
  await lay();
  await hand().press(screen.getByRole("radio", { name: "Day" }));
  await slide("tide", 100);
  expect(change).not.toHaveBeenCalled();
  for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
});

test("a drag draws the two it goes between again, and nothing else", async () => {
  const drawn = jest.fn();
  function Around() {
    const [period, setPeriod] = useState("tide");
    drawn();
    return <Period value={period} onValueChange={setPeriod} />;
  }
  await draw(<Around />);
  await lay();
  const before = drawn.mock.calls.length;
  await slide("tide", 100, 0, { steps: 40 });
  expect(drawn.mock.calls.length - before).toBe(1);
  expect(chosen()).toEqual(["Season"]);
});
