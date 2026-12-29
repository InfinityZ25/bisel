import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { HoldButton } from "@bisel/native";
import { Trash2 } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

let said: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  said.mockClear();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const press = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(screen.getByRole("button"));
const finger = () => {
  const hand = createGestureController("log");
  return { down: () => act(async () => hand.begin({ x: 20, y: 20 })), up: () => act(async () => hand.fail({ x: 20, y: 20 })) };
};
/** A button a hundred points wide. */
const lay = () => fireEvent(screen.getByRole("button"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 100, height: 44 } } });

test("held all the way it's done, once, and says so for a moment", async () => {
  const onHold = jest.fn();
  await draw(<HoldButton testID="log" icon={Trash2} done="Gone" onHold={onHold}>Hold to clear the log</HoldButton>);
  await lay();
  const hand = finger();
  await hand.down();
  await pass(1100);
  expect(onHold).not.toHaveBeenCalled();
  await pass(200);
  expect(onHold).toHaveBeenCalledTimes(1);
  expect(said).toHaveBeenCalledWith("Gone");
  await pass(300);
  // Still held, and pressed again: it's done, and takes nothing more until it's ready.
  expect(screen.getByRole("button", { name: /Gone/ })).toBeDisabled();
  await pass(900);
  expect(onHold).toHaveBeenCalledTimes(1);
  await hand.up();
  await pass(1600);
  expect(screen.getByRole("button", { name: /Hold to clear the log/ })).toBeEnabled();
  await hand.down();
  await pass(1300);
  expect(onHold).toHaveBeenCalledTimes(2);
});

test("let go early it does nothing, and held again it goes on from where it was", async () => {
  const onHold = jest.fn();
  await draw(<HoldButton testID="log" onHold={onHold}>Hold to clear the log</HoldButton>);
  await lay();
  const hand = finger();
  await hand.down();
  await pass(1000);
  await hand.up();
  await pass(16);
  await hand.down();
  // It had hardly begun to run back, so it takes less than the first time.
  await pass(700);
  expect(onHold).toHaveBeenCalledTimes(1);
  await hand.up();
  await pass(2200);
  await hand.down();
  await pass(600);
  await hand.up();
  await pass(3000);
  expect(onHold).toHaveBeenCalledTimes(1);
});

test("the hand feels each quarter, and the end", async () => {
  const haptics = jest.fn();
  await draw(<HoldButton testID="log" onHold={() => {}}>Hold to clear the log</HoldButton>, { haptics });
  await lay();
  const hand = finger();
  await hand.down();
  await pass(1000);
  expect(haptics.mock.calls).toEqual([["tick"], ["tick"], ["tick"]]);
  await pass(300);
  expect(haptics.mock.calls.at(-1)).toEqual(["thud"]);
  // Running back isn't told.
  await hand.up();
  await pass(3000);
  haptics.mockClear();
  await hand.down();
  await pass(700);
  await hand.up();
  await pass(500);
  expect(haptics.mock.calls).toEqual([["tick"], ["tick"]]);
});

test("a tap by a finger asks nothing and does nothing", async () => {
  const onHold = jest.fn();
  await draw(<HoldButton testID="log" onHold={onHold}>Hold to clear the log</HoldButton>);
  const hand = finger();
  for (let times = 0; times < 3; times++) {
    await hand.down();
    await pass(60);
    await hand.up();
    await fireEvent.press(screen.getByRole("button"));
    await pass(100);
  }
  await pass(1000);
  expect(onHold).not.toHaveBeenCalled();
  expect(said).not.toHaveBeenCalled();
});

test("what can't hold presses twice: the first asks, and is forgotten after a while", async () => {
  const onHold = jest.fn();
  await draw(<HoldButton testID="log" onHold={onHold}>Mantén para vaciar el diario</HoldButton>, { locale: "es" });
  expect(screen.getByRole("button").props.accessibilityHint).toBe("Mantén pulsado");
  await press();
  expect(said).toHaveBeenLastCalledWith("Pulsa otra vez para confirmar");
  await pass(5500);
  await press();
  await pass(400);
  expect(onHold).not.toHaveBeenCalled();
  await press();
  await pass(400);
  expect(onHold).toHaveBeenCalledTimes(1);
  expect(said).toHaveBeenLastCalledWith("Hecho");
});

test("with a screen reader on, an iPhone presses with a finger, and that counts as well", async () => {
  jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(true);
  const onHold = jest.fn();
  await draw(<HoldButton testID="log" onHold={onHold}>Hold to clear the log</HoldButton>);
  const hand = finger();
  for (let times = 0; times < 2; times++) {
    expect(onHold).not.toHaveBeenCalled();
    await hand.down();
    await pass(30);
    await hand.up();
    await fireEvent.press(screen.getByRole("button"));
    await pass(400);
  }
  expect(onHold).toHaveBeenCalledTimes(1);
});

test("off, neither holding nor pressing does it", async () => {
  const onHold = jest.fn();
  await draw(<HoldButton testID="log" disabled onHold={onHold}>Hold to clear the log</HoldButton>);
  const hand = finger();
  await hand.down();
  await pass(1500);
  await press();
  await press();
  await pass(500);
  expect(onHold).not.toHaveBeenCalled();
  expect(screen.getByRole("button")).toBeDisabled();
});

test("turned off by what it did, it finishes saying so first", async () => {
  const { rerender } = await draw(<HoldButton testID="log" done="Gone" onHold={() => {}}>Hold to clear the log</HoldButton>);
  const hand = finger();
  await hand.down();
  await pass(1300);
  await rerender(<HoldButton testID="log" done="Gone" disabled onHold={() => {}}>Hold to clear the log</HoldButton>);
  expect(screen.getByText("Gone")).toBeTruthy();
  await pass(2200);
  expect(screen.queryByText("Gone")).toBeNull();
  expect(screen.getByRole("button")).toBeDisabled();
});
