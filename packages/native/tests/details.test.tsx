import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { Delta, Meter, Stat, StatGrid, Surface, Text, Tilt, TiltLayer, Toaster, toast } from "@bisel/native";

import { layOut } from "./setup/lay";
import { draw, pass, styleOf } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const press = (name: string) => userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(screen.getByRole("button", { name }));

test("a statistic can be chosen and says what changed along with the figure", async () => {
  const select = jest.fn();
  await draw(<StatGrid><Stat label="Boarded" value={120} note={<Delta value={0.2}>since noon</Delta>} active onSelect={select} /><Stat label="Waiting" value={0} /></StatGrid>);
  const boarded = "Boarded, 120, +20% since noon";
  expect(screen.getByRole("button", { name: boarded, selected: true })).toBeTruthy();
  await press(boarded);
  expect(select).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Waiting, 0")).toBeTruthy();
});

test.each(["bar", "ring"] as const)("a %s reports every part without needing a finger", async (shape) => {
  await draw(<Meter shape={shape} label="Seats" parts={[{ label: "Upper", value: 15 }, { label: "Lower", value: 45 }]} max={80} detailed format={(n) => String(n)} />);
  const seats = screen.getByRole("meter", { name: "Seats" });
  await layOut(seats, 220, 80);
  expect(seats).toHaveAccessibilityValue({ now: 60, min: 0, max: 80, text: "60: Upper 15, Lower 45" });
});

test("a toast announces an update once and lets a press undo the work", async () => {
  const heard = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const undo = jest.fn();
  await draw(<Toaster />);
  let id = 0;
  await act(async () => { id = toast("Moving", { tone: "loading", duration: Infinity }); });
  await act(async () => toast.update(id, "Moved", { tone: "good", action: { label: "Undo", onSelect: undo } }));
  await layOut(screen.getByTestId("toasts"), 66, 22);
  await pass(400);
  expect(heard.mock.calls).toEqual([["Moving"], ["Moved. Undo"]]);
  await press("Undo");
  expect(undo).toHaveBeenCalledTimes(1);
  await pass(350);
  expect(screen.queryByTestId("toasts")).toBeNull();
});

test.each(["paper", "metal", "frosted", "glass", "liquid", "solid"] as const)("a %s surface keeps its contents when it is measured", async (material) => {
  const pane = jest.fn(() => null);
  await draw(<Surface testID="face" material={material} pane={pane}><Text>Day pass</Text></Surface>, { scheme: "dark" });
  await layOut(screen.getByTestId("face"), 240, 120);
  expect(screen.getByText("Day pass")).toBeTruthy();
  if (["glass", "frosted", "liquid"].includes(material)) expect(pane).toHaveBeenCalledWith(expect.objectContaining({ scheme: "dark", blur: expect.any(Number) }));
  else expect(pane).not.toHaveBeenCalled();
});

test.each([true, false])("a card follows a drag unless reduced motion is on (%s)", async (reducedMotion) => {
  await draw(<Tilt testID="ticket"><TiltLayer depth={4}><Text>Pass</Text></TiltLayer></Tilt>, { prefers: { reducedMotion } });
  await layOut(screen.getByTestId("ticket"), 200, 100);
  const hand = createGestureController("ticket");
  await act(async () => {
    hand.begin({ x: 20, y: 30 });
    hand.activate({ x: 40, y: 30 });
    hand.update({ x: 160, y: 30 });
  });
  await pass(300);
  const plane = () => styleOf("ticket-plane").transform as unknown[];
  expect(plane().length > 0).toBe(!reducedMotion);
  await act(async () => hand.end({ x: 160, y: 30 }));
  await pass(1800);
  expect(plane()).toEqual([]);
});
