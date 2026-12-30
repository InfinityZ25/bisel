import { act, fireEvent, screen } from "@testing-library/react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Lever, type LeverProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const engine = [{ value: 100, label: "Full" }, { value: 40, label: "Cruise" }, { value: 0, label: "Idle" }, { value: -30, label: "Reverse" }];
const Engine = (props: LeverProps) => <Lever testID="engine" aria-label="Engine" min={-30} max={100} gate={0} detents={engine} {...props} />;

/** A throttle 260 high is drawn in ems of 13. Its grip is a sine of how far it leans. */
const EM = 13;
const heightOf = (value: number) => 11.6 * EM * Math.sin(((-48 + (96 * (value + 30)) / 130) * Math.PI) / 180);
/** Goes from one value to another by the grip, and so far to the left at the end. */
async function pull(from: number, to: number, { left = 0, letGo = true } = {}) {
  const hand = createGestureController("engine");
  const at = (value: number, x = 0) => ({ x: 40, y: 22, absoluteX: 200 - x, absoluteY: 500 - heightOf(value) });
  await act(async () => {
    hand.begin(at(from));
    hand.activate(at(from));
    for (let step = 1; step <= 12; step++) hand.update(at(from + ((to - from) * step) / 12));
    for (let step = 1; step <= 4 && left; step++) hand.update(at(to, (left * step) / 4));
    if (letGo) hand.end(at(to, left));
  });
  await pass(50);
  if (letGo) await pass(800);
  return hand;
}

test("a hand on the grip moves it as it moves, and it's saved once", async () => {
  const [change, commit] = [jest.fn(), jest.fn()];
  await draw(<Engine defaultValue={40} onValueChange={change} onValueCommit={commit} />);
  await pull(40, 70);
  expect(change.mock.calls.at(-1)).toEqual([70]);
  expect(commit.mock.calls).toEqual([[70]]);
  expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 70, min: -30, max: 100 });
});

test("near a notch it falls into it, and the app and the hand are told", async () => {
  const [change, detent, haptics] = [jest.fn(), jest.fn(), jest.fn()];
  await draw(<Engine defaultValue={70} onValueChange={change} onDetent={detent} />, { haptics });
  await pull(70, 44);
  expect(change.mock.calls.at(-1)).toEqual([40]);
  expect(detent.mock.calls).toEqual([[40]]);
  expect(haptics.mock.calls).toEqual([["tick"]]);
});

test("the gate stops it on the way down, until it's taken round to the side", async () => {
  const [change, gate, haptics] = [jest.fn(), jest.fn(), jest.fn()];
  await draw(<Engine defaultValue={40} onValueChange={change} onGate={gate} />, { haptics });
  await pull(40, -30);
  expect(change.mock.calls.at(-1)).toEqual([0]);
  expect(gate).toHaveBeenCalledTimes(1);
  expect(haptics).toHaveBeenCalledWith("thud");
  await pull(0, -30, { left: 20 });
  expect(change.mock.calls.at(-1)).toEqual([-30]);
  // Nothing stands in the way of coming back.
  await pull(-30, 60);
  expect(change.mock.calls.at(-1)).toEqual([60]);
});

test("a press goes there, but not past the gate", async () => {
  const [change, commit, gate] = [jest.fn(), jest.fn(), jest.fn()];
  await draw(<Engine defaultValue={0} onValueChange={change} onValueCommit={commit} onGate={gate} />);
  const tap = createGestureController("engine-tap");
  const press = async (value: number) => {
    const at = { x: 200, y: 10 + 10 * EM - heightOf(value) };
    await act(async () => {
      tap.begin(at);
      tap.activate(at);
      tap.end(at);
    });
    await pass(800);
  };
  await press(60);
  expect(commit.mock.calls).toEqual([[60]]);
  await press(-30);
  expect(commit.mock.calls).toEqual([[60], [0]]);
  expect(gate).toHaveBeenCalledTimes(1);
  // Already at the gate, it stays there.
  await press(-30);
  expect(commit).toHaveBeenCalledTimes(2);
  expect(change.mock.calls.at(-1)).toEqual([0]);
});

test("a screen reader goes from notch to notch, stops at the gate, and hears the notch's own words", async () => {
  const [commit, gate] = [jest.fn(), jest.fn()];
  await draw(<Engine defaultValue={60} onValueCommit={commit} onGate={gate} format={(value) => `${value} %`} />);
  const lever = screen.getByRole("adjustable", { name: "Engine" });
  expect(lever).toHaveAccessibilityValue({ text: "60 %" });
  const act = (actionName: string) => fireEvent(lever, "accessibilityAction", { nativeEvent: { actionName } });
  await act("decrement");
  expect(lever).toHaveAccessibilityValue({ text: "Cruise, 40 %" });
  await act("decrement");
  await act("decrement");
  await act("increment");
  await act("more");
  expect(commit.mock.calls).toEqual([[40], [0], [-30], [0], [1]]);
  // Pressed twice, a phone would otherwise touch the middle of it, and it would go there.
  expect(lever.props.onAccessibilityTap).toEqual(expect.any(Function));
});

test("from anywhere above it the gate holds, whatever asks", async () => {
  const [commit, gate] = [jest.fn(), jest.fn()];
  await draw(<Lever aria-label="Engine" min={-30} max={100} gate={0} defaultValue={5} onValueCommit={commit} onGate={gate} />);
  await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
  expect(commit.mock.calls).toEqual([[0]]);
  expect(gate).toHaveBeenCalledTimes(1);
});

test("round an arc it goes by the angle", async () => {
  const change = jest.fn();
  const orders = [-3, -2, -1, 0, 1, 2, 3].map((value) => ({ value }));
  await draw(<Lever look="arc" testID="engine" aria-label="Order to the engine room" size={300} min={-3} max={3} defaultValue={0} detents={orders} format={(value) => (value ? `${Math.abs(value)} ${value < 0 ? "astern" : "ahead"}` : "Stop")} onValueChange={change} />);
  const hand = createGestureController("engine");
  const out = 8.65 * 15;
  const at = (degrees: number) => ({ x: 24, y: 24, absoluteX: 200 + out * Math.sin((degrees * Math.PI) / 180), absoluteY: 400 - out * Math.cos((degrees * Math.PI) / 180) });
  await act(async () => {
    hand.begin(at(0));
    hand.activate(at(0));
    for (let degrees = -10; degrees >= -80; degrees -= 10) hand.update(at(degrees));
    hand.end(at(-80));
  });
  await pass(800);
  expect(change.mock.calls).toEqual([[-1], [-2]]);
  expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ text: "2 astern" });
});

test("kept by an app that refuses, it goes back", async () => {
  await draw(<Engine value={40} />);
  const grip = screen.getByTestId("engine-grip", { includeHiddenElements: true });
  const y = 10 * EM - heightOf(40) - 22;
  const height = () => Number(JSON.stringify(grip.props.jestAnimatedStyle).match(/"translateY":(-?[\d.]+)/)?.[1]);
  expect(height()).toBeCloseTo(y);
  const hand = await pull(40, 70, { letGo: false });
  expect(height()).toBeLessThan(y - 20);
  await act(async () => hand.end());
  await pass(50);
  await pass(1500);
  expect(height()).toBeCloseTo(y);
});

test("off, nothing moves it", async () => {
  const change = jest.fn();
  await draw(<Engine disabled defaultValue={40} onValueChange={change} />);
  await pull(40, 90);
  await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole("adjustable")).toBeDisabled();
});
