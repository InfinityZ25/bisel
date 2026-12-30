import { act, screen, userEvent } from "@testing-library/react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Switch } from "@bisel/native";

import { draw, pass, styleOf } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
/** Takes the thumb this far, and lets go of it at this speed. */
async function drag(id: string, translationX: number, velocityX: number, { canceled = false } = {}) {
  const thumb = createGestureController(id);
  await act(async () => {
    thumb.begin();
    thumb.activate({ translationX: 0 });
    thumb.update({ translationX });
    if (canceled) thumb.cancel({ translationX, velocityX });
    else thumb.end({ translationX, velocityX });
  });
  await pass(500);
}

test("a press anywhere on the row turns it, and says so", async () => {
  const change = jest.fn();
  await draw(<Switch end label="The ferry is late" description="As soon as the skipper knows" onCheckedChange={change} />);
  const toggle = screen.getByRole("switch", { name: "The ferry is late" });
  expect(toggle).not.toBeChecked();
  expect(toggle.props.accessibilityHint).toBe("As soon as the skipper knows");
  await hand().press(screen.getByText("The ferry is late"));
  expect(change).toHaveBeenCalledWith(true);
  expect(toggle).toBeChecked();
});

test("kept by the app, it's what the app says", async () => {
  const change = jest.fn();
  await draw(<Switch aria-label="Lights" checked={false} onCheckedChange={change} />);
  await hand().press(screen.getByRole("switch"));
  expect(change).toHaveBeenCalledWith(true);
  expect(screen.getByRole("switch")).not.toBeChecked();
});

test("the thumb can be taken across, and thrown", async () => {
  const change = jest.fn();
  const haptics = jest.fn();
  await draw(<Switch testID="lights" aria-label="Lights" onCheckedChange={change} />, { haptics });
  await drag("lights", 12, 0);
  expect(change.mock.calls).toEqual([[true]]);
  // Hardly moved, and thrown back.
  await drag("lights", -3, -900);
  expect(change.mock.calls).toEqual([[true], [false]]);
  // Moved a little and left there, it goes back to where it was.
  await drag("lights", 3, 0);
  expect(change).toHaveBeenCalledTimes(2);
  expect(haptics.mock.calls).toEqual([["tap"], ["tap"]]);
});

test("from right to left, across is the other way", async () => {
  const change = jest.fn();
  await draw(<Switch testID="lights" aria-label="Lights" onCheckedChange={change} />, { direction: "rtl" });
  await drag("lights", 12, 0);
  expect(change).not.toHaveBeenCalled();
  await drag("lights", -12, 0);
  expect(change).toHaveBeenCalledWith(true);
});

test("taken away by something else, it changes nothing", async () => {
  const change = jest.fn();
  await draw(<Switch testID="lights" aria-label="Lights" onCheckedChange={change} />);
  await drag("lights", 14, 2000, { canceled: true });
  expect(change).not.toHaveBeenCalled();
});

test("off, neither a press nor a drag turns it", async () => {
  const change = jest.fn();
  await draw(<Switch testID="lights" disabled label="Lights" onCheckedChange={change} />);
  await hand().press(screen.getByRole("switch"));
  await drag("lights", 14, 0);
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole("switch")).toBeDisabled();
});

test("an app that says no gets the thumb back where it was", async () => {
  const change = jest.fn();
  await draw(<Switch testID="lights" aria-label="Lights" checked={false} onCheckedChange={change} />);
  await drag("lights", 14, 0);
  await pass(500);
  expect(change.mock.calls).toEqual([[true]]);
  expect(screen.getByRole("switch")).not.toBeChecked();
  expect((styleOf("lights-thumb") as { transform: [{ translateX: number }] }).transform[0].translateX).toBeCloseTo(0);
});
