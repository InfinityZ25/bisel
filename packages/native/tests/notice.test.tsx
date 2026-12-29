import { screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { Button, EmptyState, Notice, Text } from "@bisel/native";
import { Search } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const hidden = { includeHiddenElements: true };

test("a bad one is an alert and is said aloud as it appears, and the others wait to be read", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const { rerender } = await draw(<Notice tone="warn" title="It leaves late">For the tide</Notice>);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(said).not.toHaveBeenCalled();
  await rerender(<Notice open={false} tone="bad" title="Your card was turned down">Nothing was charged</Notice>);
  expect(said).not.toHaveBeenCalled();
  await rerender(<Notice open tone="bad" title="Your card was turned down">Nothing was charged</Notice>);
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(said.mock.calls).toEqual([["Your card was turned down. Nothing was charged"]]);
  said.mockRestore();
});

test("read and put away, it goes by itself and the app is told once", async () => {
  const dismiss = jest.fn();
  await draw(<Notice onDismiss={dismiss} title="El muelle norte cierra">El viernes</Notice>, { locale: "es" });
  await hand().press(screen.getByRole("button", { name: "Cerrar" }));
  expect(dismiss).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("El viernes")).toBeNull();
  await pass(500);
  expect(screen.queryByText("El viernes", hidden)).toBeNull();
});

test("held open by the app it stays, and closes when the app says", async () => {
  const notice = (open: boolean) => <Notice open={open} onDismiss={() => {}}>Closed on Friday</Notice>;
  const { rerender } = await draw(notice(true));
  await hand().press(screen.getByRole("button", { name: "Close" }));
  await pass(500);
  expect(screen.getByText("Closed on Friday")).toBeTruthy();
  await rerender(notice(false));
  await pass(500);
  expect(screen.queryByText("Closed on Friday", hidden)).toBeNull();
  await rerender(notice(true));
  expect(screen.getByText("Closed on Friday")).toBeTruthy();
});

test("what can be done about it is there to press, and without a way to put it away there's no cross", async () => {
  const move = jest.fn();
  await draw(<Notice tone="warn" title="It leaves late" action={<Button onPress={move}>Take the 11:20</Button>}>For the tide</Notice>);
  await hand().press(screen.getByRole("button", { name: "Take the 11:20" }));
  expect(move).toHaveBeenCalledTimes(1);
  expect(screen.getAllByRole("button")).toHaveLength(1);
});

test("where there's nothing it says what will be here, and how to put it there", async () => {
  const find = jest.fn();
  await draw(<EmptyState icon={Search} title="No crossings booked" action={<Button onPress={find}>Find a crossing</Button>}>Its ticket lands here</EmptyState>);
  expect(screen.getByText("No crossings booked")).toBeTruthy();
  expect(screen.getByText("Its ticket lands here")).toBeTruthy();
  await hand().press(screen.getByRole("button", { name: "Find a crossing" }));
  expect(find).toHaveBeenCalledTimes(1);
});

test("both take something of the app's in place of words", async () => {
  await draw(<><EmptyState title={<Text>Ours</Text>}><Text>And this</Text></EmptyState><Notice title={<Text>A title</Text>}><Text>A link</Text></Notice></>);
  for (const words of ["Ours", "And this", "A title", "A link"]) expect(screen.getByText(words)).toBeTruthy();
});
