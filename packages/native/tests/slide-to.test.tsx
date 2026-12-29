import { act, fireEvent, screen } from "@testing-library/react-native";
import { Profiler } from "react";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { SlideTo } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** As wide as gives the grip 264 points to go. */
const WAY = 264;
async function lay() {
  await fireEvent(screen.getByRole("button"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: WAY + 56, height: 56 } } });
  await pass(20);
}
/** Takes the grip this share of the way, and lets go of it at this speed. */
async function slide(share: number, velocityX = 0, { from = 28, forward = 1, canceled = false } = {}) {
  const hand = createGestureController("pay");
  await act(async () => {
    hand.begin({ x: from });
    hand.activate({ x: from, translationX: 0 });
    for (let step = 1; step <= 4; step++) hand.update({ translationX: (forward * share * WAY * step) / 4 });
    if (canceled) hand.cancel({ translationX: forward * share * WAY, velocityX });
    else hand.end({ translationX: forward * share * WAY, velocityX });
  });
}
const button = () => screen.getByRole("button");

test("taken across it's done, once, and says so, and then it's there to be slid again", async () => {
  const [does, land, back] = [jest.fn(), jest.fn(), jest.fn()];
  await draw(<SlideTo testID="pay" done="Paid" onSlide={does} onLand={land} onBack={back}>Slide to pay</SlideTo>);
  await lay();
  await slide(1);
  await pass(300);
  expect(does).toHaveBeenCalledTimes(1);
  expect(land).toHaveBeenCalledTimes(1);
  expect(button()).toHaveAccessibleName("Paid");
  expect(button()).toBeDisabled();
  await pass(2600);
  expect(button()).toHaveAccessibleName("Slide to pay");
  expect(button()).not.toBeDisabled();
  // Nobody turned it down.
  expect(back).not.toHaveBeenCalled();
});

test("let go too soon it runs back, and thrown from there it goes", async () => {
  const [does, back] = [jest.fn(), jest.fn()];
  await draw(<SlideTo testID="pay" onSlide={does} onBack={back}>Slide to pay</SlideTo>);
  await lay();
  await slide(0.6);
  await pass(900);
  expect(does).not.toHaveBeenCalled();
  expect(back).toHaveBeenCalledTimes(1);
  await slide(0.6, 900);
  await pass(500);
  expect(does).toHaveBeenCalledTimes(1);
});

test("only the grip is taken, and taken away by something else it does nothing", async () => {
  const does = jest.fn();
  await draw(<SlideTo testID="pay" onSlide={does}>Slide to pay</SlideTo>);
  await lay();
  await slide(1, 0, { from: 160 });
  await pass(500);
  await slide(1, 2000, { canceled: true });
  await pass(900);
  expect(does).not.toHaveBeenCalled();
});

test("it waits for a promise, and runs back if that fails", async () => {
  const back = jest.fn();
  const haptics = jest.fn();
  let fail = () => {};
  await draw(<SlideTo testID="pay" onSlide={() => new Promise<void>((_, reject) => (fail = () => reject(new Error("no"))))} onBack={back}>Slide to pay</SlideTo>, { haptics });
  await lay();
  await slide(1);
  await pass(400);
  expect(button()).toBeBusy();
  await act(async () => fail());
  await pass(900);
  expect(button()).not.toBeBusy();
  expect(button()).toHaveAccessibleName("Slide to pay");
  expect(back).toHaveBeenCalledTimes(1);
  expect(haptics.mock.calls.flat()).toEqual(["tick", "thud", "bad"]);
});

test("a screen reader presses it twice, and it waits in between", async () => {
  const does = jest.fn();
  await draw(<SlideTo testID="pay" done="Pagado" onSlide={does}>Desliza para pagar</SlideTo>, { locale: "es" });
  await lay();
  await fireEvent(button(), "accessibilityTap");
  await pass(600);
  expect(does).not.toHaveBeenCalled();
  expect(button()).toHaveAccessibleName("Pulsa otra vez para confirmar");
  await fireEvent(button(), "accessibilityTap");
  await pass(500);
  expect(does).toHaveBeenCalledTimes(1);
});

test("pressed once by a screen reader and left, it forgets", async () => {
  const does = jest.fn();
  await draw(<SlideTo testID="pay" onSlide={does}>Slide to pay</SlideTo>);
  await lay();
  await fireEvent(button(), "accessibilityTap");
  await pass(6000);
  expect(button()).toHaveAccessibleName("Slide to pay");
  expect(does).not.toHaveBeenCalled();
});

test("from right to left it's slid the other way", async () => {
  const does = jest.fn();
  await draw(<SlideTo testID="pay" onSlide={does}>Slide to pay</SlideTo>, { direction: "rtl" });
  await lay();
  await slide(1, 0, { from: WAY + 28 });
  await pass(500);
  expect(does).not.toHaveBeenCalled();
  await slide(1, 0, { from: WAY + 28, forward: -1 });
  await pass(500);
  expect(does).toHaveBeenCalledTimes(1);
});

test("off, neither a hand nor a press does it, and with again={false} it stays done", async () => {
  const does = jest.fn();
  const { rerender } = await draw(<SlideTo testID="pay" disabled onSlide={does}>Slide to pay</SlideTo>);
  await lay();
  await slide(1);
  await fireEvent(button(), "accessibilityTap");
  await fireEvent(button(), "accessibilityTap");
  await pass(500);
  expect(does).not.toHaveBeenCalled();
  await rerender(<SlideTo testID="pay" again={false} onSlide={does}>Slide to pay</SlideTo>);
  await slide(1);
  await pass(10_000);
  expect(button()).toHaveAccessibleName("Done");
  await slide(1);
  await pass(500);
  expect(does).toHaveBeenCalledTimes(1);
});

test("pressed and not slid, it only shows how: it sets off and comes back", async () => {
  const [does, back] = [jest.fn(), jest.fn()];
  await draw(<SlideTo testID="pay" onSlide={does} onBack={back}>Slide to pay</SlideTo>);
  await lay();
  const tap = createGestureController("pay-tap");
  await act(async () => {
    tap.begin({ x: 160 });
    tap.activate({ x: 160 });
    tap.end({ x: 160 });
  });
  await pass(1500);
  expect(does).not.toHaveBeenCalled();
  expect(back).not.toHaveBeenCalled();
  // And it's as ready as it was.
  await slide(1);
  await pass(400);
  expect(does).toHaveBeenCalledTimes(1);
});

test("while it's in a hand it isn't drawn again", async () => {
  const drawn = jest.fn();
  await draw(<Profiler id="slide" onRender={drawn}><SlideTo testID="pay" onSlide={() => {}}>Slide to pay</SlideTo></Profiler>);
  await lay();
  const finger = createGestureController("pay");
  await act(async () => {
    finger.begin({ x: 28 });
    finger.activate({ x: 28, translationX: 0 });
  });
  await pass(20);
  drawn.mockClear();
  for (let step = 1; step <= 30; step++) {
    await act(async () => finger.update({ translationX: step * 9 }));
    await pass(16);
  }
  expect(drawn).not.toHaveBeenCalled();
});
