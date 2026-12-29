import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { Profiler, useState } from "react";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { SwipeRow, Text, type SwipeRowProps } from "@bisel/native";
import { Pin, Trash2 } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const WIDTH = 350;
const lay = (id: string) => fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: 64 } } });
async function swipe(id: string, translationX: number, velocityX = 0, { canceled = false } = {}) {
  const hand = createGestureController(id);
  await act(async () => {
    hand.begin();
    hand.activate({ translationX: 0 });
    for (let step = 1; step <= 5; step++) hand.update({ translationX: (translationX * step) / 5 });
    if (canceled) hand.cancel({ translationX, velocityX });
    else hand.end({ translationX, velocityX });
  });
  await pass(800);
}
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const does = () => ({ archive: jest.fn(), remove: jest.fn(), keep: jest.fn() });
const row = ({ archive, remove, keep }: ReturnType<typeof does>, more: Partial<SwipeRowProps> = {}) => (
  <SwipeRow testID="row" actions={[{ label: "Archive", icon: Pin, tone: "accent", away: true, onSelect: archive }, { label: "Delete", icon: Trash2, tone: "bad", onSelect: remove }]} startActions={[{ label: "Keep", icon: Pin, onSelect: keep }]} {...more}>
    <Text>Maren Holt</Text>
  </SwipeRow>
);

test("slid aside, what's behind it is there to be pressed", async () => {
  const done = does();
  await draw(row(done));
  await lay("row");
  // Nobody has asked for it yet, so it isn't there.
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  await swipe("row", -90);
  await hand().press(screen.getByRole("button", { name: "Delete" }));
  expect(done.remove).toHaveBeenCalledTimes(1);
  await pass(800);
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  expect(done.archive).not.toHaveBeenCalled();
});

test("let go early it goes back, and a small quick one opens it", async () => {
  const done = does();
  await draw(row(done));
  await lay("row");
  await swipe("row", -40);
  expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
  await swipe("row", -40, -600);
  expect(screen.getByRole("button", { name: "Archive" })).toBeTruthy();
  // A press on the row only puts it back.
  await hand().press(screen.getByRole("button", { name: "Close" }));
  await pass(800);
  expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
});

test("slid a long way the first is done once the row has gone, and it's felt when that's far enough", async () => {
  const done = does();
  const haptics = jest.fn();
  await draw(row(done), { haptics });
  await lay("row");
  await swipe("row", -270);
  expect(haptics.mock.calls).toEqual([["press"]]);
  expect(done.archive).toHaveBeenCalledTimes(1);
  expect(done.remove).not.toHaveBeenCalled();
});

test("still there after it was carried off, it comes back", async () => {
  const done = does();
  await draw(row(done));
  await lay("row");
  await swipe("row", -270);
  await pass(900);
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  await swipe("row", 70, 200);
  await hand().press(screen.getByRole("button", { name: "Keep" }));
  expect(done.keep).toHaveBeenCalledTimes(1);
});

test("taken away by something else, it does nothing", async () => {
  const done = does();
  await draw(row(done));
  await lay("row");
  await swipe("row", -300, -2000, { canceled: true });
  expect(done.archive).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
});

test("one row is open at a time", async () => {
  await draw(
    <>
      <SwipeRow testID="one" actions={[{ label: "Archive", icon: Pin, onSelect: () => {} }]}><Text>One</Text></SwipeRow>
      <SwipeRow testID="two" actions={[{ label: "Delete", icon: Pin, onSelect: () => {} }]}><Text>Two</Text></SwipeRow>
    </>,
  );
  await lay("one");
  await lay("two");
  await swipe("one", -60);
  expect(screen.getByRole("button", { name: "Archive" })).toBeTruthy();
  await swipe("two", -60);
  expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
  expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
});

test("from right to left the end is on the other side", async () => {
  await draw(row(does()), { direction: "rtl" });
  await lay("row");
  await swipe("row", -60);
  expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy();
});

test("a screen reader has all of it as actions of the row, without a swipe", async () => {
  const done = does();
  const open = jest.fn();
  function List() {
    const [there, setThere] = useState(true);
    return there ? row({ ...done, archive: jest.fn(() => { done.archive(); setThere(false); }) }, { onPress: open, name: "Maren Holt, not read" }) : null;
  }
  await draw(<List />);
  await lay("row");
  const face = screen.getByRole("button", { name: "Maren Holt, not read" });
  expect(face.props.accessibilityActions).toEqual(["Keep", "Archive", "Delete"].map((label) => ({ name: label, label })));
  await fireEvent(face, "accessibilityTap");
  // And a finger presses the row itself.
  await hand().press(screen.getByText("Maren Holt"));
  expect(open).toHaveBeenCalledTimes(2);
  await fireEvent(face, "accessibilityAction", { nativeEvent: { actionName: "Delete" } });
  expect(done.remove).toHaveBeenCalledTimes(1);
  await pass(800);
  await fireEvent(face, "accessibilityAction", { nativeEvent: { actionName: "Archive" } });
  await pass(800);
  expect(done.archive).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("row")).toBeNull();
});

test("while it's in a hand it isn't drawn again", async () => {
  const drawn = jest.fn();
  await draw(<Profiler id="row" onRender={drawn}>{row(does())}</Profiler>);
  await lay("row");
  drawn.mockClear();
  const finger = createGestureController("row");
  await act(async () => {
    finger.begin();
    finger.activate({ translationX: 0 });
  });
  for (let step = 1; step <= 30; step++) {
    await act(async () => finger.update({ translationX: -step * 9 }));
    await pass(16);
  }
  // Once, for what's behind it.
  expect(drawn).toHaveBeenCalledTimes(1);
});
