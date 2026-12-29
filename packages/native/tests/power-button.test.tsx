import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { PowerButton } from "@bisel/native";
import { Sun } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const hidden = { includeHiddenElements: true };

test("is a switch by its name, whatever the state, and says whether it's on", async () => {
  const onPress = jest.fn();
  const { rerender } = await draw(<PowerButton label="Bilge pump" onPress={onPress} />);
  const pump = () => screen.getByRole("switch", { name: "Bilge pump" });
  expect(pump()).not.toBeChecked();
  await hand().press(pump());
  expect(onPress).toHaveBeenCalledTimes(1);
  await rerender(<PowerButton label="Bilge pump" state="on" onPress={onPress} />);
  expect(pump()).toBeChecked();
  await hand().press(pump());
  expect(onPress).toHaveBeenCalledTimes(2);
});

test("on its way it says so, and can't be pressed", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const onPress = jest.fn();
  const { rerender } = await draw(<PowerButton label="Bilge pump" onPress={onPress} />);
  await rerender(<PowerButton label="Bilge pump" state="working" onPress={onPress} />);
  expect(screen.getByRole("switch")).toBeBusy();
  expect(screen.getByRole("switch")).toBeDisabled();
  expect(said).toHaveBeenCalledWith("Loading…");
  await hand().press(screen.getByRole("switch"));
  expect(onPress).not.toHaveBeenCalled();
});

test("the hand that asked for it feels it arrive, and nobody else", async () => {
  const haptics = jest.fn();
  const { rerender } = await draw(<PowerButton label="Bilge pump" />, { haptics });
  await hand().press(screen.getByRole("switch"));
  expect(haptics.mock.calls).toEqual([["press"]]);
  await rerender(<PowerButton label="Bilge pump" state="working" />);
  await rerender(<PowerButton label="Bilge pump" state="on" />);
  expect(haptics.mock.calls).toEqual([["press"], ["thud"]]);
  // Turned off and on again by something else.
  for (const state of ["off", "working", "on"] as const) await rerender(<PowerButton label="Bilge pump" state={state} />);
  expect(haptics).toHaveBeenCalledTimes(2);
});

test("the ring wakes where the finger is, and stays asleep once it has gone", async () => {
  await draw(<PowerButton testID="pump" label="Bilge pump" size={100} />);
  const finger = createGestureController("pump");
  await act(async () => finger.begin({ x: 90, y: 50 }));
  await pass(200);
  expect(screen.getByTestId("pump-wake", hidden)).toHaveAnimatedStyle({ opacity: 1, transform: [{ rotate: "90deg" }] });
  await act(async () => finger.fail({ x: 90, y: 50 }));
  await pass(600);
  // The angle it leaves is where the light sets off from.
  expect(screen.getByTestId("pump-wake", hidden)).toHaveAnimatedStyle({ opacity: 0, transform: [{ rotate: "90deg" }] });
});

test("the light runs for as long as there's something to wait for, and then goes", async () => {
  const { rerender } = await draw(<PowerButton testID="pump" label="Bilge pump" state="working" />);
  expect(screen.getByTestId("pump-run", hidden).children).toHaveLength(1);
  await rerender(<PowerButton testID="pump" label="Bilge pump" state="on" />);
  await pass(200);
  expect(screen.getByTestId("pump-run", hidden).children).toHaveLength(1);
  await pass(400);
  // Nothing turns that nobody sees.
  expect(screen.getByTestId("pump-run", hidden).children).toHaveLength(0);
});

test("is never smaller than a finger, and a word or an icon can stand in its face", async () => {
  await draw(<><PowerButton label="Deck light" testID="lamp" size={20} icon={Sun} /><PowerButton label="Start the engine" testID="engine" size={900}>Start</PowerButton></>);
  expect(screen.getByTestId("lamp")).toHaveStyle({ width: 56, height: 56 });
  expect(screen.getByTestId("engine")).toHaveStyle({ width: 240, height: 240 });
  // It's read by its name, and what's cut in it is a picture.
  expect(screen.queryByText("Start")).toBeNull();
  expect(screen.getAllByText("Start", hidden).length).toBeGreaterThan(0);
});

test("off, a press does nothing", async () => {
  const onPress = jest.fn();
  await draw(<PowerButton label="Radar" disabled onPress={onPress} />);
  await hand().press(screen.getByRole("switch"));
  expect(onPress).not.toHaveBeenCalled();
});
