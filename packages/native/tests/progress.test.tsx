import { screen, within } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { BiselProvider, makeTheme, Placeholder, Progress, Skeleton, Spinner, type ProgressProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";
import { layOut } from "./setup/lay";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const hidden = { includeHiddenElements: true } as const;
const { colors } = makeTheme("light");
const boarding = (value?: number, more: Partial<ProgressProps> = {}) => <BiselProvider scheme="light"><Progress detailed testID="boarding" label="Boarding" value={value} max={40} {...more} /></BiselProvider>;
const bar = () => screen.getByRole("progressbar", { name: "Boarding" });

test("it says what's going on and how far it is, and nothing of it is found twice", async () => {
  await draw(boarding(18));
  expect(bar()).toHaveAccessibilityValue({ min: 0, max: 100, now: 45, text: "45%" });
  expect(screen.queryByText("Boarding")).toBeNull();
  expect(screen.getByText("Boarding", hidden)).toBeTruthy();
});

test("full, it's done, in words and in its colour", async () => {
  const { rerender } = await draw(boarding(18));
  await layOut(bar(), 200);
  await rerender(boarding(40));
  await pass(700);
  expect(bar()).toHaveAccessibilityValue({ now: 100, text: "Done" });
  expect(screen.getByText("Done", hidden)).toBeTruthy();
  expect(painted(colors.good)).toBe(true);
  // With a tone of its own it says how things stand, and stays as it is.
  await rerender(boarding(40, { tone: "warn" }));
  await pass(700);
  expect(bar()).toHaveAccessibilityValue({ text: "100%" });
  expect(painted(colors.warn)).toBe(true);
});
/** Whether anything in it has this colour. */
const painted = (color: string) => JSON.stringify(screen.toJSON()).includes(`"backgroundColor":"${color}"`);

test("without a figure it says that it's working, and with one it says which", async () => {
  const { rerender } = await draw(boarding(undefined));
  await layOut(bar(), 200);
  expect(bar()).toBeBusy();
  expect(bar()).toHaveAccessibilityValue({ text: "Loading…" });
  await pass(600);
  await rerender(boarding(10));
  expect(bar()).not.toBeBusy();
  expect(bar()).toHaveAccessibilityValue({ now: 25, text: "25%" });
  await pass(900);
  await rerender(boarding(undefined));
  await pass(300);
  await rerender(boarding(20));
  await pass(900);
  expect(bar()).toHaveAccessibilityValue({ now: 50 });
});

test("in Spanish, and with nothing to divide by", async () => {
  await draw(<><Progress label="Agua" /><Progress label="Nada" value={3} max={0} /></>, { locale: "es" });
  expect(screen.getByRole("progressbar", { name: "Agua" })).toHaveAccessibilityValue({ text: "Cargando…" });
  expect(screen.getByRole("progressbar", { name: "Nada" })).toHaveAccessibilityValue({ now: 0 });
});

const note = (ready: boolean, label?: string) => <Placeholder testID="note" ready={ready} label={label} skeleton={<Skeleton testID="shape" lines={3} />}><Text>There’s a swell past the point</Text></Placeholder>;

test("what's coming has a shape for the eye and words for the ear", async () => {
  const { rerender } = await draw(note(false, "Loading the note"));
  expect(screen.getByLabelText("Loading the note")).toBeBusy();
  expect(screen.queryByTestId("shape")).toBeNull();
  expect(screen.getByTestId("shape", hidden).children).toHaveLength(3);
  await rerender(note(true, "Loading the note"));
  expect(screen.getByText("There’s a swell past the point")).toBeTruthy();
  expect(screen.queryByLabelText("Loading the note")).toBeNull();
  await pass(500);
  expect(screen.queryByTestId("shape", hidden)).toBeNull();
});

test("there from the start it's only what it holds, and it can be waited for again", async () => {
  const { rerender } = await draw(note(true));
  expect(within(screen.getByTestId("note")).getByText("There’s a swell past the point").parent).toBe(screen.getByTestId("note"));
  await rerender(note(false));
  await pass(500);
  expect(screen.getByLabelText("Loading…")).toBeTruthy();
  expect(screen.queryByText("There’s a swell past the point", hidden)).toBeNull();
});

test("a skeleton is as large as it's told, and its lines grow with everyone's letters", async () => {
  await draw(<><Skeleton testID="face" style={{ width: 44, height: 44, borderRadius: 22 }} /><Skeleton testID="lines" lines={2} /></>, { textScale: 2 });
  expect(StyleSheet.flatten(screen.getByTestId("face", hidden).props.style)).toMatchObject({ width: 44, height: 44, borderRadius: 22 });
  const [first, last] = screen.getByTestId("lines", hidden).children as unknown as { props: { style: object } }[];
  expect(StyleSheet.flatten(first!.props.style)).toMatchObject({ height: 24, width: "96%" });
  expect(StyleSheet.flatten(last!.props.style)).toMatchObject({ height: 24, width: "62%" });
});

test("a spinner says what it waits for when it's told to, and beside words it's passed over", async () => {
  await draw(<><Spinner label="Loading the map" /><Spinner testID="quiet" /></>);
  expect(screen.getByRole("progressbar", { name: "Loading the map" })).toBeTruthy();
  expect(screen.queryByTestId("quiet")).toBeNull();
  expect(screen.getByTestId("quiet", hidden)).toBeTruthy();
});
