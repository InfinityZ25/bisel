import { act, cleanup, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { Text } from "react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { BiselProvider, Button, ConfirmDialog, Dialog, Portal, Sheet, type SheetProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

const TALL = 400;
/** A sheet that's 400 points tall, open and at rest. */
async function rise(props: Partial<SheetProps> = {}) {
  const close = jest.fn();
  function Page() {
    const [open, setOpen] = useState(true);
    return (
      <Sheet testID="seat" open={open} onClose={() => { close(); setOpen(false); }} title="Where will you sit?" {...props}>
        <Text>On deck</Text>
      </Sheet>
    );
  }
  await cleanup();
  await draw(<Page />);
  await fireEvent(screen.getByTestId("seat"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: TALL } } });
  await pass(700);
  return close;
}
/** How far below its place it's drawn. */
const lower = () => (screen.getByTestId("seat") as unknown as { props: { jestAnimatedStyle?: { value: { transform: [{ translateY: number }] } } } }).props.jestAnimatedStyle!.value.transform[0].translateY;
async function pull(down: number, velocityY = 0, { hold = 0, finish = true } = {}) {
  const finger = createGestureController("seat");
  await act(async () => {
    finger.begin({ y: 0 });
    finger.activate({ translationY: Math.sign(down) * 6 });
    finger.update({ translationY: Math.sign(down) * 6 + down });
  });
  if (hold) await pass(hold);
  if (finish) await act(async () => finger.end({ translationY: down, velocityY }));
  return finger;
}

test("it comes up from below, and what's in it is there to be found", async () => {
  await rise();
  expect(screen.getByText("On deck")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Where will you sit?" })).toBeTruthy();
  expect(lower()).toBe(0);
});

test("it follows the finger point by point, and a little pull lets it come back", async () => {
  const close = await rise();
  await pull(90, 0, { finish: false });
  expect(lower()).toBeCloseTo(90, 5);
  expect(close).not.toHaveBeenCalled();
});

test("let go near its place, it goes back to it", async () => {
  const close = await rise();
  await pull(90);
  await pass(700);
  expect(lower()).toBe(0);
  expect(close).not.toHaveBeenCalled();
});

test("thrown down it's gone, and from more than half-way it needn't be thrown", async () => {
  const thrown = await rise();
  await pull(40, 1500);
  // Twice, because React only draws what has changed once a test lets go.
  await pass(400);
  await pass(400);
  expect(thrown).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("On deck", { includeHiddenElements: true })).toBeNull();
  const dropped = await rise();
  await pull(260);
  await pass(900);
  expect(dropped).toHaveBeenCalledTimes(1);
});

test("held still before it's let go, it isn't thrown", async () => {
  const close = await rise();
  await pull(40, 1500, { hold: 200 });
  await pass(900);
  expect(close).not.toHaveBeenCalled();
});

test("pulled past its height it gives, less and less", async () => {
  await rise();
  await pull(-100, 0, { finish: false });
  expect(lower()).toBeLessThan(-20);
  expect(lower()).toBeGreaterThan(-48);
});

test("one that has something to lose can't be thrown away, nor closed while it works", async () => {
  const close = await rise({ dismissible: false });
  await pull(300, 2000);
  await pass(900);
  expect(close).not.toHaveBeenCalled();
  expect(lower()).toBe(0);
  const busy = await rise({ busy: true });
  await pull(300, 2000);
  await pass(900);
  expect(busy).not.toHaveBeenCalled();
});

test("it rests at each of its heights, and its handle takes it to the next", async () => {
  const close = await rise({ detents: [0.5, 1] });
  expect(lower()).toBe(TALL / 2);
  await pull(-60, -900);
  await pass(900);
  expect(lower()).toBe(0);
  await hand().press(screen.getByRole("button", { name: "Change height" }));
  await pass(900);
  expect(lower()).toBe(TALL / 2);
  expect(close).not.toHaveBeenCalled();
});

test("a cross closes it, called what the reader calls it", async () => {
  const close = jest.fn();
  await draw(<Sheet open onClose={close} title="Asiento" />, { locale: "es" });
  await hand().press(screen.getByRole("button", { name: "Cerrar" }));
  expect(close).toHaveBeenCalledTimes(1);
});

test("what it showed stays while it goes, though the app has nothing to put in it any more", async () => {
  const { rerender } = await draw(<Dialog open onClose={() => {}} title="Rename the Heron"><Text>Heron</Text></Dialog>);
  await pass(600);
  await rerender(<Dialog open={false} onClose={() => {}} title=""><Text>Nothing</Text></Dialog>);
  expect(screen.getByText("Heron")).toBeTruthy();
  await pass(400);
  expect(screen.queryByText("Heron", { includeHiddenElements: true })).toBeNull();
});

test("a question waits for its answer, and says what went wrong", async () => {
  const close = jest.fn();
  let fail: (error: Error) => void = () => {};
  await draw(<ConfirmDialog open onClose={close} title="Send the timetable?" confirmLabel="Send it" onConfirm={() => new Promise((_, no) => (fail = no))} />);
  await hand().press(screen.getByRole("button", { name: "Send it" }));
  expect(screen.getByRole("button", { name: /Send it/ })).toBeBusy();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await act(async () => fail(new Error("The harbour didn't answer")));
  expect(screen.getByText("The harbour didn't answer")).toBeTruthy();
  expect(close).not.toHaveBeenCalled();
});

test("one that's opened as its neighbour leaves waits for it, because an iPhone won't show the two", async () => {
  const screens = (one: boolean, other: boolean) => (
    <BiselProvider>
      <Dialog open={one} onClose={() => {}} title="First" />
      <Dialog open={other} onClose={() => {}} title="Second" />
    </BiselProvider>
  );
  const { rerender } = await render(screens(true, false));
  await pass(600);
  await rerender(screens(false, true));
  expect(screen.getByText("First")).toBeTruthy();
  expect(screen.queryByText("Second")).toBeNull();
  await pass(400);
  expect(screen.queryByText("First")).toBeNull();
  expect(screen.getByText("Second")).toBeTruthy();
});

test("opened beside one that's still open it says why nothing is seen, and inside of it, it's shown", async () => {
  const complained = jest.spyOn(console, "error").mockImplementation(() => {});
  await draw(<><Dialog open onClose={() => {}} title="First" /><Dialog open onClose={() => {}} title="Second" /></>);
  expect(complained).toHaveBeenCalledWith(expect.stringContaining("Put it inside"));
  complained.mockClear();
  await cleanup();
  await draw(<Sheet open onClose={() => {}} title="Outer"><Dialog open onClose={() => {}} title="Inner" /></Sheet>);
  await pass(100);
  expect(screen.getByText("Inner")).toBeTruthy();
  expect(complained).not.toHaveBeenCalled();
  complained.mockRestore();
});

test("a portal is drawn over everything, in whichever layer is on top", async () => {
  const page = (open: boolean) => (
    <BiselProvider>
      <Portal><Text>It was saved</Text></Portal>
      <Dialog open={open} onClose={() => {}} title="Rename it"><Button>Inside</Button></Dialog>
    </BiselProvider>
  );
  const { rerender } = await render(page(false));
  expect(screen.getAllByText("It was saved")).toHaveLength(1);
  await rerender(page(true));
  await pass(600);
  // Once, and inside of the dialog, which would cover it.
  expect(screen.getAllByText("It was saved")).toHaveLength(1);
});
