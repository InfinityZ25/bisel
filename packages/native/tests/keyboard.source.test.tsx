import { act } from "@testing-library/react-native";
import { AppState, Keyboard, Platform, type KeyboardEvent } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { Dialog } from "@bisel/native";

import { useKeyboard } from "../src/lib/keyboard";
import { useAutoFocus } from "../src/lib/layer";
import { draw, pass } from "./setup/screen";

beforeEach(() => {
  jest.useFakeTimers();
  jest.replaceProperty(Platform, "OS", "android");
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const focus = jest.fn();
function Field({ wanted }: { wanted: boolean }) {
  useAutoFocus({ current: { focus } }, wanted);
  return null;
}
const dialog = (wanted = true) => <Dialog open title="Rename" onClose={() => {}}><Field wanted={wanted} /></Dialog>;

test("a dialog waits for Android to give its window focus before asking for the keyboard", async () => {
  focus.mockClear();
  const heard = jest.spyOn(AppState, "addEventListener");
  await draw(dialog());
  const blur = heard.mock.calls.find(([name]) => name === "blur")![1] as () => void;
  await pass(80);
  expect(focus).not.toHaveBeenCalled();
  await act(async () => blur());
  await pass(41);
  expect(focus).toHaveBeenCalledTimes(1);
  await pass(500);
  expect(focus).toHaveBeenCalledTimes(1);
});

test("over another window the request goes ahead without a blur event", async () => {
  focus.mockClear();
  await draw(dialog());
  await pass(401);
  expect(focus).toHaveBeenCalledTimes(1);
});

test("a field that no longer wants focus must leave the keyboard alone", async () => {
  focus.mockClear();
  const { rerender } = await draw(dialog());
  await rerender(dialog(false));
  await pass(500);
  expect(focus).not.toHaveBeenCalled();
});

test("Android leaves the navigation bar out of its keyboard height", async () => {
  const heard = jest.spyOn(Keyboard, "addListener");
  let covers: SharedValue<number>;
  function Read() {
    covers = useKeyboard();
    return null;
  }
  await draw(<SafeAreaInsetsContext value={{ top: 0, right: 0, bottom: 24, left: 0 }}><Read /></SafeAreaInsetsContext>);
  const send = (name: string, height: number) => act(async () => {
    const [, listener] = heard.mock.calls.find(([kind]) => kind === name)!;
    listener({ endCoordinates: { height }, duration: 0 } as KeyboardEvent);
  });
  await send("keyboardDidShow", 300);
  await pass(300);
  expect(covers!.value).toBe(324);
  await send("keyboardDidHide", 0);
  await pass(300);
  expect(covers!.value).toBe(0);
});
