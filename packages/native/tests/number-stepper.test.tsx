import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Field, NumberStepper } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const hidden = { includeHiddenElements: true };
const stepper = () => screen.getByRole("adjustable");
const said = () => stepper().props["aria-valuetext"];
const button = (name: "increase" | "decrease") => screen.getByTestId(`seats-${name}`, hidden);
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
/** A button held for this long, as the system tells it. */
async function hold(name: "increase" | "decrease", ms: number) {
  await fireEvent(button(name), "buttonPressIn", { nativeEvent: {} });
  await pass(ms);
  await fireEvent(button(name), "buttonPressOut", { nativeEvent: {} });
  await fireEvent(button(name), "buttonPress", { nativeEvent: {} });
}
async function drag(across: number, { steps = 10, letGo = true } = {}) {
  const finger = createGestureController("seats");
  await act(async () => {
    finger.begin({});
    finger.activate({ translationX: 0 });
    for (let step = 1; step <= steps; step++) finger.update({ translationX: (across * step) / steps });
    if (letGo) finger.end({ translationX: across });
  });
  await pass(100);
}
async function type() {
  const finger = createGestureController("seats-tap");
  await act(async () => {
    finger.begin({});
    finger.activate({});
    finger.end({});
  });
  await pass(20);
  return screen.getByTestId("seats-input");
}

test("a press is a step, and it never leaves its limits", async () => {
  const change = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Seats" min={0} max={2} onValueChange={change} />);
  expect(stepper()).toHaveAccessibilityValue({ now: 0, min: 0, max: 2, text: "0" });
  for (let times = 0; times < 4; times++) await hand().press(button("increase"));
  expect(change.mock.calls).toEqual([[1], [2]]);
  await hand().press(button("decrease"));
  expect(said()).toBe("1");
});

test("held it runs, quicker and quicker, and stops when it's let go", async () => {
  const change = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Leaflets" min={1} max={2000} defaultValue={250} onValueChange={change} />);
  await fireEvent(button("increase"), "buttonPressIn", { nativeEvent: {} });
  await pass(390);
  // It may still be the start of a scroll.
  expect(change).not.toHaveBeenCalled();
  await pass(500);
  const first = change.mock.calls.length;
  await pass(500);
  const second = change.mock.calls.length - first;
  expect(first).toBeGreaterThan(2);
  expect(second).toBeGreaterThan(first);
  await pass(1500);
  // By now it goes by tens, and by round ones.
  expect(change.mock.calls.at(-1)![0] % 10).toBe(0);
  await fireEvent(button("increase"), "buttonPressOut", { nativeEvent: {} });
  await fireEvent(button("increase"), "buttonPress", { nativeEvent: {} });
  const count = change.mock.calls.length;
  await pass(1000);
  expect(change).toHaveBeenCalledTimes(count);
});

test("held at its limit it stops by itself, and a short press after it still counts", async () => {
  const change = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Seats" max={3} onValueChange={change} />);
  await hold("increase", 2000);
  expect(change.mock.calls).toEqual([[1], [2], [3]]);
  // One that became a scroll: down and up, and never a press.
  await fireEvent(button("decrease"), "buttonPressIn", { nativeEvent: {} });
  await fireEvent(button("decrease"), "buttonPressOut", { nativeEvent: {} });
  await pass(600);
  expect(change).toHaveBeenCalledTimes(3);
  await hold("decrease", 60);
  expect(change).toHaveBeenLastCalledWith(2);
});

test("the figure is taken sideways, strains past its end and comes back", async () => {
  const change = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Seats" min={1} max={9} defaultValue={2} onValueChange={change} />);
  await drag(28);
  expect(change.mock.calls.at(-1)).toEqual([4]);
  await drag(-200, { letGo: false });
  expect(said()).toBe("1");
  const lean = () => (screen.getByTestId("seats-figure", hidden).props as { jestAnimatedStyle: { value: { transform: [{ translateX: number }] } } }).jestAnimatedStyle.value.transform[0].translateX;
  expect(lean()).toBeLessThan(-6);
  expect(lean()).toBeGreaterThan(-11);
});

test("from right to left, onwards is to the left", async () => {
  const change = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Seats" max={9} defaultValue={4} onValueChange={change} />, { direction: "rtl" });
  await drag(-28);
  expect(change.mock.calls.at(-1)).toEqual([6]);
});

test("pressed, it's typed in: at once if it can be, and rounded and kept within its limits at the end", async () => {
  const change = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Rope" min={1.5} max={8} step={0.5} defaultValue={2.5} format={(value) => `${value.toFixed(1)} cm`} onValueChange={change} />, { locale: "es" });
  expect(said()).toBe("2.5 cm");
  const field = await type();
  expect(field.props).toMatchObject({ value: "2,5", keyboardType: "decimal-pad" });
  await fireEvent.changeText(field, "4,5");
  expect(change.mock.calls).toEqual([[4.5]]);
  await fireEvent.changeText(field, "1");
  expect(change).toHaveBeenCalledTimes(1);
  await fireEvent.changeText(field, "12");
  await fireEvent(field, "blur");
  expect(change).toHaveBeenLastCalledWith(8);
  expect(screen.queryByTestId("seats-input")).toBeNull();
  // What isn't a number changes nothing.
  await fireEvent.changeText(await type(), "rope");
  await fireEvent(screen.getByTestId("seats-input"), "blur");
  expect(change).toHaveBeenCalledTimes(2);
});

test("kept by the app, it's what the app says", async () => {
  const change = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Seats" value={3} onValueChange={change} />);
  await hand().press(button("increase"));
  await hand().press(button("increase"));
  expect(change.mock.calls).toEqual([[4], [4]]);
  expect(said()).toBe("3");
});

test("a screen reader finds one thing, steps it, hears its unit and can type", async () => {
  const change = jest.fn();
  await draw(<Field label="Nights" hint="Thirty at most"><NumberStepper testID="seats" min={1} max={30} defaultValue={3} format={(value) => `${value} nights`} onValueChange={change} /></Field>);
  const one = screen.getByRole("adjustable", { name: "Nights" });
  expect(one.props.accessibilityHint).toBe("Thirty at most");
  expect(screen.queryAllByRole("button")).toHaveLength(0);
  await fireEvent(one, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  await fireEvent(one, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  await fireEvent(one, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
  expect(change.mock.calls).toEqual([[4], [5], [4]]);
  expect(said()).toBe("4 nights");
  await fireEvent(one, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
  expect(screen.getByTestId("seats-input").props["aria-label"]).toBe("Nights");
});

test("each step is felt, and the end otherwise", async () => {
  const haptics = jest.fn();
  await draw(<NumberStepper testID="seats" aria-label="Seats" max={2} />, { haptics });
  await hold("increase", 60);
  await pass(50);
  await hold("increase", 60);
  await pass(50);
  await hold("increase", 60);
  expect(haptics.mock.calls).toEqual([["tick"], ["tap"], ["tap"]]);
});

test("off, nothing changes it", async () => {
  const change = jest.fn();
  await draw(<Field label="Berth" disabled><NumberStepper testID="seats" defaultValue={14} onValueChange={change} /></Field>);
  await hand().press(button("increase"));
  await fireEvent(stepper(), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  await drag(60);
  expect(change).not.toHaveBeenCalled();
  expect(stepper()).toBeDisabled();
});
