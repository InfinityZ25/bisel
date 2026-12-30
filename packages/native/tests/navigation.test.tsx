import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Accordion, Disclosure, TabBar, Tabs, Text } from "@bisel/native";
import { CalendarDays, FileText, Plus, Star } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const press = (name: string) => userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(screen.getByRole("button", { name }));
const layout = { nativeEvent: { layout: { width: 320, height: 80, x: 0, y: 0 } } };
const sections = [
  { value: "route", label: "Route", content: <Text>North pier</Text> },
  { value: "crew", label: "Crew", count: 3, content: <Text>Three aboard</Text> },
];

test("a tab names its count, and a kept panel leaves the reading order while it is away", async () => {
  const change = jest.fn();
  await draw(<Tabs label="Crossing" items={sections} keepMounted onValueChange={change} />);
  expect(screen.getByRole("button", { name: "Route", selected: true })).toBeTruthy();
  expect(screen.queryByText("Three aboard")).toBeNull();
  await press("Crew, 3");
  await pass(700);
  expect(screen.getByRole("button", { name: "Crew, 3", selected: true })).toBeTruthy();
  expect(screen.getByText("Three aboard")).toBeTruthy();
  expect(screen.queryByText("North pier")).toBeNull();
  expect(screen.getByText("North pier", { includeHiddenElements: true })).toBeTruthy();
  await press("Crew, 3");
  expect(change.mock.calls).toEqual([["crew"]]);
});

test.each(["ltr", "rtl"] as const)("a panel pulled far enough changes tabs in %s, unless the gesture is cancelled", async (direction) => {
  const change = jest.fn();
  await draw(<Tabs testID="boat" label="Crossing" items={sections} onValueChange={change} />, { direction });
  await fireEvent(screen.getByTestId("boat-panel-route").parent!, "layout", layout);
  const translationX = direction === "rtl" ? 220 : -220;
  async function pull(cancel: boolean) {
    const finger = createGestureController("boat-panel");
    await act(async () => {
      finger.begin();
      finger.activate({ translationX: 0 });
      finger.update({ translationX });
      if (cancel) finger.cancel({ translationX, velocityX: 0 });
      else finger.end({ translationX, velocityX: 0 });
    });
    await pass(700);
  }
  await pull(true);
  expect(change).not.toHaveBeenCalled();
  await pull(false);
  expect(change.mock.calls).toEqual([["crew"]]);
  expect(screen.getByText("Three aboard")).toBeTruthy();
});

test.each(["bar", "float", "notch", "blocks"] as const)("the %s bar separates a destination, a second press and an action", async (variant) => {
  const [change, select, add] = [jest.fn(), jest.fn(), jest.fn()];
  const places = [{ id: "times", label: "Times", icon: CalendarDays }, { href: "/logs", label: "Logs", icon: FileText, badge: 2, onSelect: select }, { label: "Saved", icon: Star }];
  await draw(<TabBar label="Places" testID="places" places={places} defaultValue="times" variant={variant} action={{ label: "Add", icon: Plus, onSelect: add }} onValueChange={change} />, { locale: "es" });
  await fireEvent(screen.getByTestId("places"), "layout", layout);
  await press("Logs, 2 nuevos");
  await press("Logs, 2 nuevos");
  await press("Add");
  expect(select).toHaveBeenCalledTimes(2);
  expect(add).toHaveBeenCalledTimes(1);
  expect(change.mock.calls).toEqual([["/logs", places[1]]]);
  expect(screen.getByRole("button", { name: "Logs, 2 nuevos", selected: true })).toBeTruthy();
});

test("a navigator can stop a change and keeps its route parameters", async () => {
  const navigation = { emit: jest.fn().mockReturnValueOnce({ defaultPrevented: true }), navigate: jest.fn() };
  const state = { index: 0, routes: [{ key: "one", name: "Times" }, { key: "two", name: "Logs", params: { page: 2 } }] };
  await draw(<TabBar label="Places" testID="places" navigator={{ state, navigation, descriptors: { two: { options: { title: "My logs" } } } }} />);
  await fireEvent(screen.getByTestId("places"), "layout", layout);
  await press("My logs");
  expect(navigation.emit).toHaveBeenCalledWith({ type: "tabPress", target: "two", canPreventDefault: true });
  expect(navigation.navigate).not.toHaveBeenCalled();
  await press("My logs");
  expect(navigation.navigate.mock.calls).toEqual([["Logs", { page: 2 }]]);
});

test("an accordion can trade one answer for the next without closing a separate disclosure", async () => {
  await draw(<><Disclosure title="Cost">Six crowns</Disclosure><Accordion name="times" items={[{ title: "Daily", content: "Morning", defaultOpen: true }, { title: "Sunday", content: "Afternoon" }]} /></>);
  await press("Cost");
  await press("Sunday");
  await pass(700);
  expect(screen.getByText("Six crowns")).toBeTruthy();
  expect(screen.getByText("Afternoon")).toBeTruthy();
  expect(screen.queryByText("Morning")).toBeNull();
  expect(screen.getByRole("button", { name: "Daily", expanded: false })).toBeTruthy();
});
