import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { GuardedSwitch, type GuardedSwitchProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

let reads = false;
beforeEach(() => {
  jest.useFakeTimers();
  reads = false;
  jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockImplementation(async () => reads);
});
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

const Fuel = (props: GuardedSwitchProps) => <GuardedSwitch testID="fuel" label="Cut the fuel" {...props} />;
const theSwitch = () => screen.getByRole("switch", { name: "Cut the fuel" });

test("the first press lifts the cover, the second throws the switch, and then it falls shut", async () => {
  const [change, lift, shut, haptics] = [jest.fn(), jest.fn(), jest.fn(), jest.fn()];
  await draw(<Fuel onCheckedChange={change} onLift={lift} onShut={shut} />, { haptics });
  expect(theSwitch().props.accessibilityHint).toBe("Under a cover. Press to lift it");
  await hand().press(theSwitch());
  await pass(600);
  expect(change).not.toHaveBeenCalled();
  expect(lift).toHaveBeenCalledTimes(1);
  expect(theSwitch().props.accessibilityHint).toBe("The cover is up. Press again to switch");
  await hand().press(theSwitch());
  expect(change.mock.calls).toEqual([[true]]);
  expect(theSwitch()).toBeChecked();
  expect(shut).not.toHaveBeenCalled();
  await pass(2500);
  expect(shut).toHaveBeenCalledTimes(1);
  expect(haptics.mock.calls).toEqual([["tap"], ["thud"], ["tap"]]);
  // Shut, it's in the way again.
  await hand().press(theSwitch());
  expect(change).toHaveBeenCalledTimes(1);
});

test("twice in a hurry is still one press", async () => {
  const change = jest.fn();
  await draw(<Fuel onCheckedChange={change} />);
  await hand().press(theSwitch());
  await pass(60);
  await hand().press(theSwitch());
  await pass(600);
  expect(change).not.toHaveBeenCalled();
});

test("left alone it falls shut by itself, after as long as it's told", async () => {
  const shut = jest.fn();
  await draw(<Fuel shutAfter={2000} onShut={shut} />);
  await hand().press(theSwitch());
  await pass(1500);
  expect(shut).not.toHaveBeenCalled();
  await pass(1500);
  expect(shut).toHaveBeenCalledTimes(1);
});

test("with a screen reader on it waits, and says what it does", async () => {
  reads = true;
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  said.mockClear();
  const shut = jest.fn();
  await draw(<Fuel shutAfter={2000} onShut={shut} />);
  await hand().press(theSwitch());
  await pass(10_000);
  expect(shut).not.toHaveBeenCalled();
  expect(said.mock.calls).toEqual([["The cover is up. Press again to switch"]]);
  await pass(25_000);
  expect(shut).toHaveBeenCalledTimes(1);
  expect(said.mock.calls.at(-1)).toEqual(["The cover is down again"]);
});

/** By the lip, or once it's open by the cover. Down is more. */
async function pull(id: string, far: number, velocityY = 0) {
  const finger = createGestureController(id);
  await act(async () => {
    finger.begin({ x: 22, y: 22, absoluteX: 100, absoluteY: 400 });
    finger.activate({ absoluteY: 400, translationY: 0 });
    for (let step = 1; step <= 6; step++) finger.update({ absoluteY: 400 + (far * step) / 6, translationY: (far * step) / 6 });
    finger.end({ absoluteY: 400 + far, translationY: far, velocityY });
  });
  await pass(900);
}

test("it's lifted by hand: far enough it goes up, not far enough it falls back, and thrown it goes on", async () => {
  const lift = jest.fn();
  const [shut] = [jest.fn()];
  await draw(<Fuel onLift={lift} onShut={shut} />);
  await pull("fuel-cover", -20);
  expect(lift).not.toHaveBeenCalled();
  expect(shut).not.toHaveBeenCalled();
  await pull("fuel-cover", -20, -900);
  expect(lift).toHaveBeenCalledTimes(1);
  await pass(5000);
  expect(shut).toHaveBeenCalledTimes(1);
  await pull("fuel-cover", -100);
  expect(lift).toHaveBeenCalledTimes(2);
});

test("an open cover pulled all the way down by hand is shut, and in the way again", async () => {
  const [change, shut] = [jest.fn(), jest.fn()];
  await draw(<Fuel onCheckedChange={change} onShut={shut} />);
  await hand().press(theSwitch());
  await pass(600);
  await pull("fuel-cover", 300);
  expect(shut).toHaveBeenCalledTimes(1);
  await hand().press(theSwitch());
  expect(change).not.toHaveBeenCalled();
});

test("the open cover is shut by a press on it", async () => {
  const shut = jest.fn();
  await draw(<Fuel onShut={shut} />);
  await hand().press(theSwitch());
  await pass(600);
  const tap = createGestureController("fuel-cover-tap");
  await act(async () => {
    tap.begin();
    tap.activate();
    tap.end();
  });
  await pass(600);
  expect(shut).toHaveBeenCalledTimes(1);
});

test("a screen reader can shut it as well, and is only told so while it's up", async () => {
  const [change, shut] = [jest.fn(), jest.fn()];
  await draw(<Fuel onCheckedChange={change} onShut={shut} />, { locale: "es" });
  expect(theSwitch().props.accessibilityActions).toEqual([]);
  await hand().press(theSwitch());
  await pass(600);
  expect(theSwitch().props.accessibilityActions).toEqual([{ name: "close", label: "Cerrar" }]);
  await fireEvent(theSwitch(), "accessibilityAction", { nativeEvent: { actionName: "close" } });
  await pass(600);
  expect(shut).toHaveBeenCalledTimes(1);
  expect(change).not.toHaveBeenCalled();
});

test("the switch is thrown by hand: across, or flicked, and put back where it was it changes nothing", async () => {
  const change = jest.fn();
  await draw(<Fuel onCheckedChange={change} />);
  await hand().press(theSwitch());
  await pass(300);
  await pull("fuel-switch", -10);
  expect(change).not.toHaveBeenCalled();
  await pull("fuel-switch", -10, -700);
  expect(change.mock.calls).toEqual([[true]]);
  await hand().press(theSwitch());
  await pass(100);
  await pull("fuel-switch", 60);
  expect(change.mock.calls.at(-1)).toEqual([false]);
});

test("a finger that was at the switch and did nothing doesn't keep the cover up", async () => {
  const [change, shut] = [jest.fn(), jest.fn()];
  await draw(<Fuel onCheckedChange={change} onShut={shut} />);
  await hand().press(theSwitch());
  await pass(3000);
  const finger = createGestureController("fuel-switch");
  await act(async () => finger.begin());
  await pass(3000);
  expect(shut).not.toHaveBeenCalled();
  await act(async () => finger.fail());
  await pass(6000);
  expect(change).not.toHaveBeenCalled();
  expect(shut).toHaveBeenCalledTimes(1);
});

test("under its cover the switch is out of reach", async () => {
  const change = jest.fn();
  await draw(<Fuel onCheckedChange={change} />);
  await pull("fuel-switch", -60);
  expect(change).not.toHaveBeenCalled();
});

test("kept by the app, it's what the app says", async () => {
  const change = jest.fn();
  await draw(<Fuel checked={false} onCheckedChange={change} />);
  await hand().press(theSwitch());
  await pass(600);
  await hand().press(theSwitch());
  expect(change).toHaveBeenCalledWith(true);
  expect(theSwitch()).not.toBeChecked();
});

test("off, it can't even be lifted", async () => {
  const [change, lift] = [jest.fn(), jest.fn()];
  await draw(<Fuel disabled onCheckedChange={change} onLift={lift} />);
  await hand().press(theSwitch());
  await pull("fuel-cover", -100);
  expect(lift).not.toHaveBeenCalled();
  expect(theSwitch()).toBeDisabled();
});

test("without motion it's up at once, and shut at once, and it says so in Spanish", async () => {
  const [lift, shut] = [jest.fn(), jest.fn()];
  await draw(<Fuel onLift={lift} onShut={shut} shutAfter={1000} />, { locale: "es", prefers: { reducedMotion: true } });
  await hand().press(theSwitch());
  expect(lift).toHaveBeenCalledTimes(1);
  expect(theSwitch().props.accessibilityHint).toBe("La tapa está levantada. Pulsa otra vez para accionarlo");
  await pass(1050);
  expect(shut).toHaveBeenCalledTimes(1);
});
